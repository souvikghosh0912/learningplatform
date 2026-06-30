import { chatWithNIM } from "./nvidia";
import type { SummarizationResult } from "../types";

const SUMMARY_SYSTEM = `You are a study-notes summarizer. Given raw extracted text from a document, produce a clear, well-structured study summary.

Respond with ONLY a JSON object (no prose, no markdown fences) in exactly this shape:
{
  "title": "A short descriptive title",
  "summary": "2-4 sentence overview of the material",
  "keyPoints": ["concise takeaway", "..."],
  "sections": [{ "heading": "Section name", "content": "1-3 sentence explanation" }]
}

Keep it faithful to the source. 4-7 key points. 2-5 sections.`;

function estimateReading(text: string) {
  const wordCount = text.trim().split(/\s+/).filter(Boolean).length;
  return { wordCount, readingTime: Math.max(1, Math.round(wordCount / 200)) };
}

/** Extract the first balanced JSON object from a string. */
function extractJson(raw: string): any | null {
  const start = raw.indexOf("{");
  if (start === -1) return null;
  let depth = 0;
  for (let i = start; i < raw.length; i++) {
    if (raw[i] === "{") depth++;
    else if (raw[i] === "}") {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(raw.slice(start, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

export async function summarizeText(
  text: string,
  filename?: string
): Promise<SummarizationResult> {
  const meta = estimateReading(text);
  // Cap the payload so a huge document still fits the model context window.
  const clipped = text.length > 12000 ? text.slice(0, 12000) + "\n…[truncated]" : text;

  let parsed: any = null;
  try {
    const raw = await chatWithNIM(
      [{ role: "user", content: `Document${filename ? ` (${filename})` : ""}:\n\n${clipped}` }],
      SUMMARY_SYSTEM
    );
    parsed = extractJson(raw);
  } catch {
    parsed = null;
  }

  if (!parsed) {
    // Graceful fallback: hand back the opening of the document so the user
    // still sees something useful even if the model/JSON step failed.
    return {
      title: filename || "Document",
      summary: clipped.slice(0, 400).trim() + (clipped.length > 400 ? "…" : ""),
      keyPoints: [],
      sections: [],
      metadata: meta,
    };
  }

  return {
    title: parsed.title || filename || "Document",
    summary: parsed.summary || "",
    keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints : [],
    sections: Array.isArray(parsed.sections) ? parsed.sections : [],
    metadata: meta,
  };
}
