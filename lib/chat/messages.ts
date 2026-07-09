// Conversion between persisted Message rows and AI SDK UIMessages.
import type { UIMessage } from "ai";

// Concatenated text content of a UIMessage (for persistence + search).
export function uiMessageText(message: UIMessage): string {
  return message.parts
    .filter(
      (part): part is Extract<typeof part, { type: "text" }> =>
        part.type === "text"
    )
    .map((part) => part.text)
    .join("\n\n");
}

interface MessageRow {
  id: string;
  role: string;
  content: string;
  parts: unknown;
}

export function toUIMessage(row: MessageRow): UIMessage {
  const parts = Array.isArray(row.parts)
    ? (row.parts as UIMessage["parts"])
    : [{ type: "text" as const, text: row.content }];
  return {
    id: row.id,
    role: row.role as UIMessage["role"],
    parts,
  };
}

// First user message → chat title (single line, hard cap).
export function deriveChatTitle(text: string): string {
  const collapsed = text.replace(/\s+/g, " ").trim();
  if (!collapsed) return "New chat";
  return collapsed.length > 60 ? `${collapsed.slice(0, 57)}…` : collapsed;
}
