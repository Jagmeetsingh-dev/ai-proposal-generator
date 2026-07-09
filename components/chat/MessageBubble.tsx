"use client";

import type { UIMessage } from "ai";

import { Markdown } from "@/components/chat/Markdown";
import { cn } from "@/lib/utils";

// User turns read as lightweight bubbles; assistant turns blend into the page.
export function MessageBubble({ message }: { message: UIMessage }) {
  const isUser = message.role === "user";

  const text = message.parts
    .filter(
      (part): part is Extract<typeof part, { type: "text" }> =>
        part.type === "text"
    )
    .map((part) => part.text)
    .join("\n\n");

  if (!text.trim()) return null;

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div
          className={cn(
            "max-w-[80%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-secondary px-4 py-2.5 text-sm leading-relaxed"
          )}
        >
          {text}
        </div>
      </div>
    );
  }

  return (
    <div className="animate-slide-up-fade">
      <Markdown>{text}</Markdown>
    </div>
  );
}
