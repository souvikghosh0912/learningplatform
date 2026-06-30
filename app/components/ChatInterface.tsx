"use client";

import { useEffect, useRef, useState } from "react";
import type { ChatMessage, Source, SummarizationResult } from "../types";
import { parseAIResponse } from "../lib/parseResponse";
import MessageBubble from "./MessageBubble";
import Canvas from "./Canvas";

/** Decode a UTF-8 string from a base64 header value. */
function decodeB64Utf8(b64: string): string {
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

let idCounter = 0;
function newId() {
  idCounter += 1;
  return `m${idCounter}-${Date.now().toString(36)}`;
}

const SUGGESTIONS = [
  { label: "Explain the Krebs cycle, step by step", icon: "🧬" },
  { label: "Quiz me on the causes of World War I", icon: "📜" },
  { label: "Visualize how binary search works", icon: "🔎" },
  { label: "Compare mitosis and meiosis in a table", icon: "🔬" },
];

export default function ChatInterface() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [canvasMsg, setCanvasMsg] = useState<ChatMessage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [streaming, setStreaming] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    // Stay pinned to the bottom while streaming, but don't fight a user who
    // has scrolled up to re-read.
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 160;
    if (nearBottom) el.scrollTo({ top: el.scrollHeight });
  }, [messages, busy]);

  function toApiMessage(m: ChatMessage) {
    return { role: m.role, content: m.content };
  }

  /** Turn the fully-streamed text into a typed assistant message. */
  function finalize(
    history: ChatMessage[],
    id: string,
    full: string,
    sources?: Source[]
  ) {
    const parsed = parseAIResponse(full);
    const assistant: ChatMessage = {
      id,
      role: "assistant",
      content: parsed.message,
      kind: parsed.type,
      viz: parsed.type === "visualization" ? parsed.metadata.visualizationData : undefined,
      code:
        parsed.type === "code"
          ? { language: parsed.metadata.codeLanguage, code: parsed.metadata.code }
          : undefined,
      mcq:
        parsed.type === "mcq"
          ? { question: parsed.metadata.question, options: parsed.metadata.options }
          : undefined,
      sources,
    };
    setMessages([...history, assistant]);
    if (assistant.kind === "visualization" || assistant.kind === "code") {
      setCanvasMsg(assistant);
    }
  }

  function stop() {
    abortRef.current?.abort();
  }

  async function send(text: string, attachment?: ChatMessage["attachment"]) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    setError(null);

    const userMsg: ChatMessage = {
      id: newId(),
      role: "user",
      content: trimmed,
      kind: "text",
      attachment,
    };
    const history = [...messages, userMsg];
    const placeholderId = newId();
    setMessages([
      ...history,
      { id: placeholderId, role: "assistant", content: "", kind: "text", pending: true },
    ]);
    setInput("");
    setBusy(true);
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    let full = "";
    let sources: Source[] | undefined;

    const renderLive = () =>
      setMessages([
        ...history,
        { id: placeholderId, role: "assistant", content: full, kind: "text", pending: true },
      ]);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history.map(toApiMessage) }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error || "Request failed");
      }

      const sHeader = res.headers.get("X-Sources");
      if (sHeader) {
        try {
          sources = JSON.parse(decodeB64Utf8(sHeader));
        } catch {
          /* ignore malformed header */
        }
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        full += decoder.decode(value, { stream: true });
        renderLive();
      }

      finalize(history, placeholderId, full, sources);
    } catch (e: any) {
      if (e?.name === "AbortError") {
        // Keep whatever streamed before the user hit stop.
        if (full.trim()) finalize(history, placeholderId, full, sources);
        else setMessages(history);
      } else {
        setMessages(history);
        setError(e?.message || "Something went wrong. Check your API keys in .env.");
      }
    } finally {
      abortRef.current = null;
      setStreaming(false);
      setBusy(false);
    }
  }

  async function uploadFile(f: File) {
    setError(null);
    setBusy(true);
    const attachment = { name: f.name, type: f.type };
    const userMsg: ChatMessage = {
      id: newId(),
      role: "user",
      content: `Please summarize **${f.name}** for me.`,
      kind: "text",
      attachment,
    };
    const history = [...messages, userMsg];
    setMessages([...history, { id: newId(), role: "assistant", content: "", kind: "text", pending: true }]);
    setFile(null);
    if (fileRef.current) fileRef.current.value = "";

    try {
      const form = new FormData();
      form.append("file", f);
      const res = await fetch("/api/upload", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Upload failed");

      const summary: SummarizationResult = data.summary;
      const assistant: ChatMessage = {
        id: newId(),
        role: "assistant",
        content: formatSummary(summary),
        kind: "text",
      };
      setMessages([...history, assistant]);
    } catch (e: any) {
      setMessages(history);
      setError(e?.message || "Couldn't read that file. Supported: images, PDF, DOCX, and text.");
    } finally {
      setBusy(false);
    }
  }

  function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (f) setFile(f);
  }

  function submit() {
    if (file) {
      void uploadFile(file);
    } else {
      void send(input);
    }
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  }

  const empty = messages.length === 0;

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-paper">
      {/* ── Conversation column ─────────────────────────────── */}
      <section className="flex min-w-0 flex-1 flex-col">
        <Header onReset={() => { setMessages([]); setCanvasMsg(null); setError(null); }} hasMessages={!empty} />

        <div ref={scrollRef} className="scroll-slim min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
            {empty ? (
              <EmptyState onPick={(t) => void send(t)} onUploadClick={() => fileRef.current?.click()} />
            ) : (
              <div className="flex flex-col gap-6">
                {messages.map((m, i) => (
                  <MessageBubble
                    key={m.id}
                    message={m}
                    isLatest={i === messages.length - 1}
                    onAnswerMCQ={(choice) => void send(choice)}
                    onOpenCanvas={setCanvasMsg}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ── Composer ──────────────────────────────────────── */}
        <div className="border-t border-line bg-paper/80 px-4 pb-4 pt-3 backdrop-blur sm:px-6">
          <div className="mx-auto w-full max-w-3xl">
            {error && (
              <div className="mb-2 rounded-lg border border-[#d1495b]/30 bg-[#d1495b]/10 px-3 py-2 text-sm text-[#9e2f3f]">
                {error}
              </div>
            )}
            {file && (
              <div className="mb-2 flex items-center gap-2">
                <span className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-2.5 py-1 text-xs text-ink">
                  <span className="text-violet">●</span>
                  {file.name}
                  <button onClick={() => { setFile(null); if (fileRef.current) fileRef.current.value = ""; }} className="text-muted hover:text-ink" aria-label="Remove file">
                    ✕
                  </button>
                </span>
                <span className="text-xs text-muted">Send to extract &amp; summarize</span>
              </div>
            )}
            <div className="flex items-end gap-2 rounded-2xl border border-line bg-surface p-2 shadow-card focus-within:border-violet">
              <button
                onClick={() => fileRef.current?.click()}
                disabled={busy}
                aria-label="Attach a file"
                className="flex h-9 w-9 flex-none items-center justify-center rounded-xl text-muted transition hover:bg-paper hover:text-violet disabled:opacity-40"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                </svg>
              </button>
              <input ref={fileRef} type="file" className="hidden" onChange={onPickFile} accept="image/*,.pdf,.docx,.txt,.md" />
              <textarea
                ref={taRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={onKeyDown}
                rows={1}
                placeholder="Ask anything — or paste notes to study…"
                disabled={busy}
                className="max-h-40 min-h-[2.25rem] flex-1 resize-none bg-transparent py-2 text-[15px] leading-relaxed text-ink outline-none placeholder:text-muted"
              />
              {streaming ? (
                <button
                  onClick={stop}
                  aria-label="Stop generating"
                  className="flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-ink text-white transition hover:opacity-90"
                >
                  <span className="h-3 w-3 rounded-[3px] bg-white" />
                </button>
              ) : (
                <button
                  onClick={submit}
                  disabled={busy || (!input.trim() && !file)}
                  aria-label="Send"
                  className="flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-violet text-white transition hover:bg-violet-deep disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {busy ? (
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  ) : (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z" />
                    </svg>
                  )}
                </button>
              )}
            </div>
            <p className="mt-1.5 text-center text-[11px] text-muted">
              Socratic can ask clarifying questions, search the web, and draw what it explains.
            </p>
          </div>
        </div>
      </section>

      {/* ── Canvas (desktop side panel) ─────────────────────── */}
      {canvasMsg && (
        <aside className="hidden w-[44%] max-w-[680px] flex-none animate-canvas-in border-l border-line bg-surface lg:block">
          <Canvas message={canvasMsg} onClose={() => setCanvasMsg(null)} />
        </aside>
      )}

      {/* ── Canvas (mobile overlay sheet) ───────────────────── */}
      {canvasMsg && (
        <div className="fixed inset-0 z-30 flex flex-col bg-paper lg:hidden">
          <Canvas message={canvasMsg} onClose={() => setCanvasMsg(null)} />
        </div>
      )}
    </div>
  );
}

function Header({ onReset, hasMessages }: { onReset: () => void; hasMessages: boolean }) {
  return (
    <header className="flex flex-none items-center justify-between border-b border-line px-4 py-3 sm:px-6">
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet font-display text-sm font-bold text-white shadow-card">
          S
        </div>
        <div className="leading-none">
          <p className="font-display text-[15px] font-bold tracking-tight text-ink">Socratic</p>
          <p className="mt-0.5 text-[11px] text-muted">Learn by being asked</p>
        </div>
      </div>
      {hasMessages && (
        <button
          onClick={onReset}
          className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3 py-1.5 text-sm font-medium text-ink transition hover:border-violet hover:text-violet-deep"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
          New
        </button>
      )}
    </header>
  );
}

function EmptyState({
  onPick,
  onUploadClick,
}: {
  onPick: (text: string) => void;
  onUploadClick: () => void;
}) {
  return (
    <div className="flex flex-col items-center pt-[8vh] text-center">
      <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-muted shadow-card">
        <span className="h-1.5 w-1.5 rounded-full bg-violet" />
        Your AI study partner
      </span>
      <h1 className="max-w-xl font-display text-4xl font-bold leading-[1.1] tracking-tight text-ink sm:text-5xl">
        What should we <span className="hl-strong">figure out</span> together?
      </h1>
      <p className="mt-4 max-w-md font-read text-lg leading-relaxed text-muted">
        I&apos;ll ask a question or two to find your level, then explain step by step —
        drawing diagrams and quizzing you as we go.
      </p>

      <div className="mt-8 grid w-full max-w-xl grid-cols-1 gap-2.5 sm:grid-cols-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s.label}
            onClick={() => onPick(s.label)}
            className="group flex items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-3 text-left text-sm text-ink shadow-card transition hover:-translate-y-0.5 hover:border-violet hover:shadow-lift"
          >
            <span className="text-lg leading-none">{s.icon}</span>
            <span className="leading-snug">{s.label}</span>
          </button>
        ))}
      </div>

      <button
        onClick={onUploadClick}
        className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-violet-deep transition hover:text-violet"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" />
        </svg>
        …or upload notes, a PDF, or a photo to summarize
      </button>
    </div>
  );
}

function formatSummary(s: SummarizationResult): string {
  if (!s) return "I read your file but couldn't build a summary.";
  const parts: string[] = [];
  if (s.title) parts.push(`## ${s.title}`);
  if (s.summary) parts.push(s.summary);
  if (s.keyPoints?.length) {
    parts.push("**Key points**");
    parts.push(s.keyPoints.map((k) => `- ${k}`).join("\n"));
  }
  if (s.sections?.length) {
    parts.push(
      s.sections.map((sec) => `### ${sec.heading}\n${sec.content}`).join("\n\n")
    );
  }
  if (s.metadata?.readingTime) {
    parts.push(`_~${s.metadata.readingTime} min read · ${s.metadata.wordCount ?? "?"} words_`);
  }
  return parts.join("\n\n");
}
