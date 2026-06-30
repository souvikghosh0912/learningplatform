import { NextRequest, NextResponse } from "next/server";
import { streamChatWithNIM } from "@/app/lib/nvidia";
import { searchWeb } from "@/app/lib/tavily";
import { SYSTEM_PROMPT } from "@/app/lib/prompts";
import { parseAIResponse } from "@/app/lib/parseResponse";
import { pool } from "@/app/lib/db";

export const runtime = "nodejs";

const SEARCH_TRIGGERS = ["current", "latest", "recent", "news", "search"];

export async function POST(req: NextRequest) {
  const { messages, conversationId } = await req.json();

  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    return NextResponse.json({ error: "Invalid messages format" }, { status: 400 });
  }

  const lastMessage = messages[messages.length - 1];
  const lower = (lastMessage?.content ?? "").toLowerCase();

  // Web search runs *before* streaming since it augments the prompt and its
  // sources are sent up-front in a response header.
  let searchResults: any = null;
  let enhancedContext = "";
  if (SEARCH_TRIGGERS.some((t) => lower.includes(t))) {
    try {
      searchResults = await searchWeb(lastMessage.content, 3);
      enhancedContext = `\n\n[Web Search Results for context]:\n${searchResults.answer}\n\nSources:\n${searchResults.results
        .map((r: any) => `- ${r.title}: ${r.content.substring(0, 200)}...`)
        .join("\n")}`;
    } catch (error) {
      console.error("Web search failed:", error);
    }
  }

  const aiMessages = messages.map((msg: any) => ({
    role: msg.role,
    content: msg.content + (msg === lastMessage && searchResults ? enhancedContext : ""),
  }));

  const encoder = new TextEncoder();
  let full = "";

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const delta of streamChatWithNIM(aiMessages, SYSTEM_PROMPT)) {
          full += delta;
          controller.enqueue(encoder.encode(delta));
        }
      } catch (error: any) {
        console.error("Chat stream error:", error);
        if (!full) {
          controller.enqueue(
            encoder.encode(
              "⚠️ I couldn't reach the model. Check NVIDIA_NIM_API_KEY and the chat endpoint in .env."
            )
          );
        }
      } finally {
        controller.close();
      }

      // Persist after the stream completes (best-effort, non-blocking failure).
      if (conversationId && full) {
        try {
          const parsed = parseAIResponse(full);
          const client = await pool.connect();
          try {
            await client.query(
              "INSERT INTO messages (conversation_id, role, content, type) VALUES ($1, $2, $3, $4)",
              [conversationId, "user", lastMessage.content, "text"]
            );
            await client.query(
              "INSERT INTO messages (conversation_id, role, content, type, metadata) VALUES ($1, $2, $3, $4, $5)",
              [conversationId, "assistant", parsed.message, parsed.type, JSON.stringify(parsed.metadata)]
            );
          } finally {
            client.release();
          }
        } catch (error) {
          console.error("Failed to persist messages:", error);
        }
      }
    },
  });

  const headers: Record<string, string> = {
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    "X-Accel-Buffering": "no",
  };
  if (searchResults) {
    const sources = searchResults.results.map((r: any) => ({ title: r.title, url: r.url }));
    headers["X-Sources"] = Buffer.from(JSON.stringify(sources)).toString("base64");
  }

  return new Response(stream, { headers });
}
