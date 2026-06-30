export interface ParsedResponse {
  /** Prose with any viz/code block removed (viz only). */
  message: string;
  type: "text" | "mcq" | "visualization" | "code";
  metadata: any;
}

/**
 * Inspect a completed model response and classify it as a visualization,
 * code, MCQ, or plain text answer. Pure string work so it can run on both the
 * server (for persistence) and the client (after a stream finishes).
 */
export function parseAIResponse(response: string): ParsedResponse {
  // Visualization block
  const vizMatch = response.match(/```visualization\s*([\s\S]*?)```/);
  if (vizMatch) {
    try {
      const visualizationData = JSON.parse(vizMatch[1].trim());
      return {
        message: response.replace(/```visualization\s*[\s\S]*?```/, "").trim(),
        type: "visualization",
        metadata: { visualizationData },
      };
    } catch {
      /* fall through to other formats if the JSON isn't complete/valid */
    }
  }

  // Fenced code block
  const codeMatch = response.match(/```(\w+)?\s*([\s\S]*?)```/);
  if (codeMatch) {
    return {
      message: response,
      type: "code",
      metadata: {
        codeLanguage: codeMatch[1] || "plaintext",
        code: codeMatch[2].trim(),
      },
    };
  }

  // MCQ: "**Question:** ...\n\n1. ...\n2. ..."
  const mcqPattern = /\*\*Question:\*\*\s*(.*?)\n\n((?:\d+\.\s*.*?\n?)+)/s;
  const mcqMatch = response.match(mcqPattern);
  if (mcqMatch) {
    const question = mcqMatch[1].trim();
    const options = mcqMatch[2]
      .split(/\n/)
      .filter((line) => line.trim())
      .map((line) => line.replace(/^\d+\.\s*/, "").trim());
    return {
      message: response,
      type: "mcq",
      metadata: { question, options },
    };
  }

  return { message: response, type: "text", metadata: {} };
}
