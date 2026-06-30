import { NextRequest, NextResponse } from "next/server";
import { summarizeText } from "@/app/lib/summarize";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Pull plain text out of an uploaded file based on its type. */
async function extractText(
  buffer: Buffer,
  filename: string,
  mime: string
): Promise<string> {
  const name = filename.toLowerCase();

  if (mime.startsWith("image/") || /\.(png|jpe?g|gif|webp|bmp)$/.test(name)) {
    const Tesseract = await import("tesseract.js");
    const {
      data: { text },
    } = await Tesseract.recognize(buffer, "eng");
    return text;
  }

  if (mime === "application/pdf" || name.endsWith(".pdf")) {
    // Import the internal entry to skip pdf-parse's debug self-test, which
    // tries to read a bundled sample PDF and throws under Next's bundler.
    const pdf = (await import("pdf-parse/lib/pdf-parse.js")).default as (
      b: Buffer
    ) => Promise<{ text: string }>;
    const { text } = await pdf(buffer);
    return text;
  }

  if (
    mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    name.endsWith(".docx")
  ) {
    const mammoth = await import("mammoth");
    const { value } = await mammoth.extractRawText({ buffer });
    return value;
  }

  // Plain text / markdown / anything else readable as UTF-8.
  return buffer.toString("utf-8");
}

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const file = form.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const text = await extractText(buffer, file.name, file.type);

    if (!text || !text.trim()) {
      return NextResponse.json(
        { error: "Couldn't extract any text from that file." },
        { status: 422 }
      );
    }

    const summary = await summarizeText(text, file.name);

    return NextResponse.json({
      filename: file.name,
      extractedText: text.length > 20000 ? text.slice(0, 20000) : text,
      summary,
    });
  } catch (error: any) {
    console.error("Upload processing error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to process the uploaded file" },
      { status: 500 }
    );
  }
}
