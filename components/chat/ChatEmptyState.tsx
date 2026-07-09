"use client";

import { FileText, Receipt, Scale, Sparkles } from "lucide-react";

// First-run canvas for a fresh chat: a quiet greeting + starting points.
const SUGGESTIONS = [
  {
    icon: FileText,
    label: "Draft a project proposal",
    prompt: "I need a proposal for a client project. Can you help me put one together?",
  },
  {
    icon: Scale,
    label: "Ask a contract question",
    prompt: "What clauses should a freelance web development contract always include?",
  },
  {
    icon: Receipt,
    label: "Get pricing advice",
    prompt: "How should I structure pricing and payment milestones for a mid-sized client project?",
  },
];

export function ChatEmptyState({
  onPick,
  disabled,
}: {
  onPick: (prompt: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-col items-center gap-8 pt-24 text-center">
      <div className="space-y-2">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10">
          <Sparkles className="h-6 w-6 text-primary" />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">
          What are we drafting today?
        </h1>
        <p className="mx-auto max-w-md text-sm text-muted-foreground">
          Describe the engagement in your own words — I&apos;ll ask for
          whatever else I need before creating documents.
        </p>
      </div>

      <div className="grid w-full gap-2 sm:grid-cols-3">
        {SUGGESTIONS.map((s) => (
          <button
            key={s.label}
            type="button"
            disabled={disabled}
            onClick={() => onPick(s.prompt)}
            className="flex flex-col items-start gap-2 rounded-xl border bg-card p-4 text-left shadow-soft transition-colors hover:bg-accent disabled:opacity-50"
          >
            <s.icon className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium">{s.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
