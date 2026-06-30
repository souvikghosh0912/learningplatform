"use client";

import { useMemo } from "react";
import type { ChatMessage } from "../types";
import { renderMarkdown } from "../lib/markdown";
import MCQCard from "./MCQCard";

interface MessageBubbleProps {
  message: ChatMessage;
  onAnswerMCQ: (choice: string) => void;
  onOpenCanvas: (message: ChatMessage) => void;
  isLatest: boolean;
}

function ThinkingDots() {
  return (
    <span className="inline-flex items-center gap-1 py-1" aria-label="Thinking">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="h-1.5 w-1.5 rounded-full bg-violet animate-pulse-dot"
          style={{ animationDelay: `${i * 0.16}s` }}
        />
      ))}
    </span>
  );
}

export default function MessageBubble({
  message,
  onAnswerMCQ,
  onOpenCanvas,
  isLatest,
}: MessageBubbleProps) {
  const isUser = message.role === "user";
  const html = useMemo(() => renderMarkdown(message.content), [message.content]);

  if (isUser) {
    return (
      <div className="flex animate-fade-up justify-end">
        <div className="max-w-[80%]">
          {message.attachment && (
            <div className="mb-1.5 flex justify-end">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1 text-xs text-muted">
                <PaperclipIcon />
                {message.attachment.name}
              </span>
            </div>
          )}
          <div className="rounded-2xl rounded-br-md bg-ink px-4 py-2.5 text-[15px] leading-relaxed text-paper">
            {message.content}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex animate-fade-up gap-3">
      <Avatar />
      <div className="min-w-0 flex-1 pt-0.5">
        <div className="mb-1 flex items-baseline gap-2">
          <span className="font-display text-sm font-semibold text-ink">
            Socratic
          </span>
          {message.kind === "visualization" && (
            <span className="text-[11px] uppercase tracking-wide text-violet">
              · visual
            </span>
          )}
          {message.kind === "code" && (
            <span className="text-[11px] uppercase tracking-wide text-violet">
              · canvas
            </span>
          )}
        </div>

        {message.pending && !message.content ? (
          <ThinkingDots />
        ) : (
          <>
            {message.content && (
              <div className="prose-tutor">
                <span dangerouslySetInnerHTML={{ __html: html }} />
                {message.pending && (
                  <span className="ml-0.5 inline-block h-[1.05em] w-[2px] -translate-y-[0.1em] animate-pulse bg-violet align-middle" />
                )}
              </div>
            )}

            {message.kind === "mcq" && message.mcq && (
              <div className="mt-3 max-w-md">
                <MCQCard
                  question={message.mcq.question}
                  options={message.mcq.options}
                  onAnswer={onAnswerMCQ}
                  disabled={!isLatest}
                />
              </div>
            )}

            {(message.kind === "visualization" || message.kind === "code") && (
              <button
                onClick={() => onOpenCanvas(message)}
                className="mt-3 inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-sm font-medium text-ink shadow-card transition hover:border-violet hover:text-violet-deep"
              >
                {message.kind === "visualization" ? <ChartIcon /> : <CodeIcon />}
                {message.kind === "visualization"
                  ? message.viz?.title
                    ? `Open “${message.viz.title}”`
                    : "Open visualization"
                  : "Open in code canvas"}
                <ArrowIcon />
              </button>
            )}

            {message.sources && message.sources.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-wide text-muted">
                  <GlobeIcon /> Sources
                </span>
                {message.sources.map((s, i) => (
                  <a
                    key={i}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="max-w-[220px] truncate rounded-full border border-line bg-surface px-2.5 py-1 text-xs text-violet-deep transition hover:border-violet"
                    title={s.title}
                  >
                    {s.title}
                  </a>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Avatar() {
  return (
    <div className="flex h-8 w-8 flex-none items-center justify-center rounded-xl bg-violet font-display text-sm font-bold text-white shadow-card">
      S
    </div>
  );
}

function PaperclipIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />
    </svg>
  );
}

function ChartIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 3v16a2 2 0 0 0 2 2h16" />
      <path d="m7 14 3-3 3 3 5-5" />
    </svg>
  );
}

function CodeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="16 18 22 12 16 6" />
      <polyline points="8 6 2 12 8 18" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg className="ml-0.5 text-muted" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7 17 17 7M9 7h8v8" />
    </svg>
  );
}

function GlobeIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
    </svg>
  );
}
