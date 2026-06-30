"use client";

import { useMemo, useState } from "react";

interface CodeCanvasProps {
  code: string;
  language: string;
}

const PREVIEWABLE = ["html", "htm", "xml", "svg"];

/**
 * Wrap a raw snippet in a full HTML document when it isn't already one, so
 * loose markup / CSS / JS still renders in the sandboxed preview frame.
 */
function buildDocument(code: string, language: string): string {
  const lang = language.toLowerCase();
  const looksLikeDoc = /<html[\s>]/i.test(code) || /<!doctype/i.test(code);
  if (looksLikeDoc) return code;

  if (lang === "css") {
    return `<!doctype html><html><head><style>${code}</style></head><body><p style="font-family:system-ui">CSS applied — add HTML to see it in action.</p></body></html>`;
  }
  if (lang === "js" || lang === "javascript") {
    return `<!doctype html><html><head><meta charset="utf-8"></head><body><script>${code}<\/script></body></html>`;
  }
  return `<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:system-ui;margin:16px;color:#17171c}</style></head><body>${code}</body></html>`;
}

export default function CodeCanvas({ code, language }: CodeCanvasProps) {
  const canPreview = PREVIEWABLE.includes(language.toLowerCase()) || /<[a-z]/i.test(code);
  const [tab, setTab] = useState<"preview" | "code">(canPreview ? "preview" : "code");
  const [copied, setCopied] = useState(false);

  const srcDoc = useMemo(() => buildDocument(code, language), [code, language]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
      <div className="flex items-center justify-between border-b border-line bg-paper/60 px-2 py-1.5">
        <div className="flex items-center gap-1">
          {canPreview && (
            <TabButton active={tab === "preview"} onClick={() => setTab("preview")}>
              Preview
            </TabButton>
          )}
          <TabButton active={tab === "code"} onClick={() => setTab("code")}>
            Code
          </TabButton>
        </div>
        <div className="flex items-center gap-2 pr-1">
          <span className="font-mono text-[11px] uppercase tracking-wide text-muted">
            {language || "text"}
          </span>
          <button
            onClick={copy}
            className="rounded-lg border border-line bg-surface px-2 py-1 text-xs font-medium text-ink transition hover:border-violet hover:text-violet-deep"
          >
            {copied ? "Copied ✓" : "Copy"}
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1">
        {tab === "preview" && canPreview ? (
          <iframe
            title="Code preview"
            srcDoc={srcDoc}
            sandbox="allow-scripts"
            className="h-full w-full bg-white"
          />
        ) : (
          <pre className="scroll-slim h-full overflow-auto bg-ink p-4 font-mono text-[13px] leading-relaxed text-paper/90">
            <code>{code}</code>
          </pre>
        )}
      </div>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={[
        "rounded-lg px-3 py-1 text-sm font-medium transition",
        active ? "bg-surface text-ink shadow-card" : "text-muted hover:text-ink",
      ].join(" ")}
    >
      {children}
    </button>
  );
}
