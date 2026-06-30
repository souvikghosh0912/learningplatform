"use client";

import { useState } from "react";

interface MCQCardProps {
  question: string;
  options: string[];
  /** Called with the chosen option text so the conversation can continue. */
  onAnswer: (choice: string) => void;
  disabled?: boolean;
}

const LETTERS = ["A", "B", "C", "D", "E", "F"];

export default function MCQCard({
  question,
  options,
  onAnswer,
  disabled,
}: MCQCardProps) {
  const [chosen, setChosen] = useState<number | null>(null);

  function choose(index: number) {
    if (chosen !== null || disabled) return;
    setChosen(index);
    onAnswer(options[index]);
  }

  return (
    <div className="rounded-2xl border border-line bg-surface p-1 shadow-card">
      <div className="flex items-center gap-2 px-4 pt-3 pb-2">
        <span className="inline-flex h-5 items-center rounded-full bg-violet-soft px-2 text-[11px] font-semibold uppercase tracking-wide text-violet-deep">
          Quick check
        </span>
        <span className="text-xs text-muted">Pick one to keep going</span>
      </div>
      <p className="px-4 pb-3 font-display text-[15px] font-semibold leading-snug text-ink">
        {question}
      </p>
      <div className="flex flex-col gap-1.5 p-1.5">
        {options.map((option, i) => {
          const isChosen = chosen === i;
          const locked = chosen !== null;
          return (
            <button
              key={i}
              onClick={() => choose(i)}
              disabled={locked || disabled}
              className={[
                "group flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition",
                isChosen
                  ? "border-violet bg-violet-soft text-ink"
                  : locked
                    ? "border-transparent bg-transparent text-muted opacity-60"
                    : "border-line bg-paper/40 text-ink hover:border-violet hover:bg-violet-soft/60",
              ].join(" ")}
            >
              <span
                className={[
                  "flex h-6 w-6 flex-none items-center justify-center rounded-lg font-display text-xs font-bold transition",
                  isChosen
                    ? "bg-violet text-white"
                    : "bg-surface text-muted group-hover:bg-violet group-hover:text-white",
                ].join(" ")}
              >
                {LETTERS[i] ?? i + 1}
              </span>
              <span className="leading-snug">{option}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
