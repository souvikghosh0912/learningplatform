import axios from 'axios';

const NVIDIA_API_KEY = process.env.NVIDIA_NIM_API_KEY;
const NVIDIA_CHAT_ENDPOINT = process.env.NVIDIA_NIM_CHAT_ENDPOINT || 'https://integrate.api.nvidia.com/v1/chat/completions';

// Change the chat model here — or, preferably, set NVIDIA_NIM_MODEL in .env so
// you never have to touch code. Used by both the streaming chat and the
// document summarizer.
const NVIDIA_CHAT_MODEL = process.env.NVIDIA_NIM_MODEL || 'meta/llama-3.1-70b-instruct';
const NVIDIA_EMBEDDING_MODEL = process.env.NVIDIA_NIM_EMBEDDING_MODEL || 'nvidia/nv-embedqa-e5-v5';

export async function chatWithNIM(messages: any[], systemPrompt?: string) {
  try {
    const response = await axios.post(
      NVIDIA_CHAT_ENDPOINT,
      {
        model: NVIDIA_CHAT_MODEL,
        messages: [
          ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
          ...messages
        ],
        temperature: 0.7,
        max_tokens: 2048,
      },
      {
        headers: {
          'Authorization': `Bearer ${NVIDIA_API_KEY}`,
          'Content-Type': 'application/json',
        },
      }
    );

    return response.data.choices[0].message.content;
  } catch (error: any) {
    console.error('NVIDIA NIM API error:', error.response?.data || error.message);
    throw new Error('Failed to get AI response');
  }
}

/**
 * Stream a chat completion token-by-token. Yields text deltas as they arrive
 * from NVIDIA NIM's OpenAI-compatible SSE response (`stream: true`).
 */
export async function* streamChatWithNIM(
  messages: any[],
  systemPrompt?: string
): AsyncGenerator<string> {
  const response = await fetch(NVIDIA_CHAT_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${NVIDIA_API_KEY}`,
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify({
      model: NVIDIA_CHAT_MODEL,
      messages: [
        ...(systemPrompt ? [{ role: "system", content: systemPrompt }] : []),
        ...messages,
      ],
      temperature: 0.7,
      max_tokens: 2048,
      stream: true,
    }),
  });

  if (!response.ok || !response.body) {
    const detail = await response.text().catch(() => "");
    console.error("NVIDIA NIM stream error:", response.status, detail);
    throw new Error("Failed to get AI response");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    // SSE frames are separated by newlines; keep the trailing partial line.
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const data = trimmed.slice(5).trim();
      if (data === "[DONE]") return;
      try {
        const json = JSON.parse(data);
        const delta = json?.choices?.[0]?.delta?.content;
        if (delta) yield delta as string;
      } catch {
        /* ignore keep-alive / non-JSON frames */
      }
    }
  }
}

export async function generateEmbedding(text: string): Promise<number[]> {
  try {
    const response = await axios.post(
      process.env.NVIDIA_NIM_EMBEDDING_ENDPOINT || 'https://integrate.api.nvidia.com/v1/embeddings',
      {
        input: text,
        model: NVIDIA_EMBEDDING_MODEL,
      },
      {
        headers: {
          'Authorization': `Bearer ${NVIDIA_API_KEY}`,
          'Content-Type': 'application/json',
        },
      }
    );

    return response.data.data[0].embedding;
  } catch (error: any) {
    console.error('Embedding generation error:', error.response?.data || error.message);
    throw new Error('Failed to generate embedding');
  }
}
