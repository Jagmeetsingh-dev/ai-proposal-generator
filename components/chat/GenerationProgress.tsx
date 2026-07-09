"use client";

import { Check, CircleAlert, Loader2 } from "lucide-react";

import {
  PIPELINE_STEPS,
  type GenerationProgressData,
} from "@/lib/chat/generation";
import { cn } from "@/lib/utils";

// Live checklist rendered from `data-generation-progress` parts. The active
// step is derived: first step not yet done.
export function GenerationProgress({ data }: { data: GenerationProgressData }) {
  const doneSet = new Set(data.done);
  const complete = PIPELINE_STEPS.every((s) => doneSet.has(s.key));
  const activeKey = data.failed
    ? null
    : PIPELINE_STEPS.find((s) => !doneSet.has(s.key))?.key ?? null;

  return (
    <div className="max-w-sm rounded-xl border bg-card p-4 shadow-soft">
      <p className="mb-3 text-sm font-medium">
        {data.failed
          ? "Generation stopped"
          : complete
            ? "Documents ready"
            : "Creating your documents…"}
      </p>
      <ol className="space-y-2">
        {PIPELINE_STEPS.map((step) => {
          const isDone = doneSet.has(step.key);
          const isActive = step.key === activeKey;
          return (
            <li
              key={step.key}
              className={cn(
                "flex items-center gap-2.5 text-sm",
                isDone
                  ? "text-foreground"
                  : isActive
                    ? "text-foreground"
                    : "text-muted-foreground"
              )}
            >
              {isDone ? (
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-success text-success-foreground">
                  <Check className="h-3 w-3" />
                </span>
              ) : isActive ? (
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
              ) : (
                <span className="h-4 w-4 rounded-full border-2 border-border" />
              )}
              {step.label}
            </li>
          );
        })}
      </ol>
      {data.failed && (
        <p className="mt-3 flex items-start gap-1.5 text-sm text-destructive">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          {data.failed}
        </p>
      )}
    </div>
  );
}
