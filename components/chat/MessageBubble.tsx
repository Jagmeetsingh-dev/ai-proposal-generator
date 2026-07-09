"use client";

import type { UIMessage } from "ai";

import { Markdown } from "@/components/chat/Markdown";
import { GenerationProgress } from "@/components/chat/GenerationProgress";
import { DocumentCards } from "@/components/chat/DocumentCards";
import type {
  GeneratedDocumentsData,
  GenerationProgressData,
} from "@/lib/chat/generation";

// User turns read as lightweight bubbles; assistant turns blend into the page
// and render their parts in order: prose, live generation progress, document
// cards. Tool-call bookkeeping parts are not rendered.
export function MessageBubble({ message }: { message: UIMessage }) {
  if (message.role === "user") {
    const text = message.parts
      .filter(
        (part): part is Extract<typeof part, { type: "text" }> =>
          part.type === "text"
      )
      .map((part) => part.text)
      .join("\n\n");
    if (!text.trim()) return null;

    return (
      <div className="flex justify-end">
        <div className="max-w-[80%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-secondary px-4 py-2.5 text-sm leading-relaxed">
          {text}
        </div>
      </div>
    );
  }

  const rendered = message.parts
    .map((part, index) => {
      if (part.type === "text" && part.text.trim()) {
        return (
          <div key={index} className="animate-slide-up-fade">
            <Markdown>{part.text}</Markdown>
          </div>
        );
      }
      if (part.type === "data-generation-progress") {
        return (
          <GenerationProgress
            key={index}
            data={part.data as GenerationProgressData}
          />
        );
      }
      if (part.type === "data-generated-documents") {
        return (
          <DocumentCards
            key={index}
            data={part.data as GeneratedDocumentsData}
          />
        );
      }
      return null;
    })
    .filter(Boolean);

  if (rendered.length === 0) return null;
  return <div className="space-y-4">{rendered}</div>;
}
