"use client";

import type { ChatMessage } from "../types";
import VisualizationRenderer from "./VisualizationRenderer";
import CodeCanvas from "./CodeCanvas";

interface CanvasProps {
  message: ChatMessage;
  onClose: () => void;
}

export default function Canvas({ message, onClose }: CanvasProps) {
  const isCode = message.kind === "code" && message.code;

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-6 items-center rounded-md bg-violet-soft px-2 font-display text-[11px] font-bold uppercase tracking-wide text-violet-deep">
            {isCode ? "Code canvas" : "Visual"}
          </span>
          <span className="truncate font-display text-sm font-semibold text-ink">
            {isCode ? "Live preview" : message.viz?.title ?? "Visualization"}
          </span>
        </div>
        <button
          onClick={onClose}
          aria-label="Close canvas"
          className="flex h-7 w-7 items-center justify-center rounded-lg text-muted transition hover:bg-paper hover:text-ink"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div className="scroll-slim min-h-0 flex-1 overflow-auto p-4">
        {isCode ? (
          <div className="h-[min(70vh,640px)]">
            <CodeCanvas code={message.code!.code} language={message.code!.language} />
          </div>
        ) : message.viz ? (
          <VisualizationRenderer block={message.viz} />
        ) : (
          <p className="text-sm text-muted">Nothing to display.</p>
        )}
      </div>
    </div>
  );
}
