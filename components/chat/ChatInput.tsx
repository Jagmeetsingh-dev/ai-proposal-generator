"use client";

import * as React from "react";
import { ArrowUp, Loader2, Paperclip } from "lucide-react";

import { AutoTextarea } from "@/components/ui/auto-textarea";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

// Floating glass composer: Enter sends, Shift+Enter breaks the line.
export function ChatInput({
  onSend,
  busy,
  placeholder = "Describe the document you need, or just ask a question…",
}: {
  onSend: (text: string) => void;
  busy: boolean;
  placeholder?: string;
}) {
  const [value, setValue] = React.useState("");

  const submit = () => {
    const text = value.trim();
    if (!text || busy) return;
    onSend(text);
    setValue("");
  };

  return (
    <div className="glass rounded-2xl p-2">
      <AutoTextarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            submit();
          }
        }}
        placeholder={placeholder}
        rows={1}
        className="max-h-48 resize-none border-0 bg-transparent px-3 py-2.5 text-[15px] shadow-none focus-visible:ring-0"
        aria-label="Message"
      />
      <div className="flex items-center justify-between px-1 pb-0.5">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground"
              disabled
              aria-label="Attach files (coming soon)"
            >
              <Paperclip />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Attachments coming soon</TooltipContent>
        </Tooltip>
        <Button
          type="button"
          size="icon"
          className="h-8 w-8 rounded-full"
          onClick={submit}
          disabled={busy || !value.trim()}
          aria-label="Send message"
        >
          {busy ? <Loader2 className="animate-spin" /> : <ArrowUp />}
        </Button>
      </div>
    </div>
  );
}
