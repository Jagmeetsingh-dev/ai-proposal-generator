"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";

import { MessageBubble } from "@/components/chat/MessageBubble";
import { ChatInput } from "@/components/chat/ChatInput";
import { ChatEmptyState } from "@/components/chat/ChatEmptyState";

export function ChatView({
  chatId,
  initialMessages,
  canChat,
}: {
  chatId: string;
  initialMessages: UIMessage[];
  canChat: boolean;
}) {
  const router = useRouter();
  const transport = React.useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        body: { chatId },
      }),
    [chatId]
  );

  const { messages, sendMessage, status, error } = useChat({
    id: chatId,
    messages: initialMessages,
    transport,
  });

  // The first exchange sets the chat title server-side — refresh the shell
  // (sidebar recents) once the stream settles.
  const wasStreaming = React.useRef(false);
  React.useEffect(() => {
    if (status === "streaming") wasStreaming.current = true;
    if (status === "ready" && wasStreaming.current) {
      wasStreaming.current = false;
      router.refresh();
    }
  }, [status, router]);

  const bottomRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  const busy = status === "submitted" || status === "streaming";

  const send = (text: string) => {
    if (!text.trim() || busy) return;
    void sendMessage({ text });
  };

  return (
    <div className="flex h-[calc(100vh-0px)] flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl px-4 py-8">
          {messages.length === 0 ? (
            <ChatEmptyState onPick={send} disabled={!canChat} />
          ) : (
            <div className="space-y-6">
              {messages.map((message) => (
                <MessageBubble key={message.id} message={message} />
              ))}
              {status === "submitted" && (
                <div className="flex items-center gap-1.5 px-1 text-muted-foreground">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-current" />
                  <span className="text-sm">Thinking…</span>
                </div>
              )}
              {error && (
                <p className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
                  {error.message || "Something went wrong. Try again."}
                </p>
              )}
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      <div className="mx-auto w-full max-w-3xl px-4 pb-6">
        {canChat ? (
          <ChatInput onSend={send} busy={busy} />
        ) : (
          <p className="rounded-xl border bg-card px-4 py-3 text-center text-sm text-muted-foreground">
            You have read-only access in this organization.
          </p>
        )}
      </div>
    </div>
  );
}
