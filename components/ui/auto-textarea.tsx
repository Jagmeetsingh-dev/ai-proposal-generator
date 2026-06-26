"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * A textarea that grows with its content. Used for inline document editing so
 * prose never scrolls inside a fixed box.
 */
export const AutoTextarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, value, onChange, ...props }, forwardedRef) => {
  const innerRef = React.useRef<HTMLTextAreaElement | null>(null);

  const setRef = (node: HTMLTextAreaElement | null) => {
    innerRef.current = node;
    if (typeof forwardedRef === "function") forwardedRef(node);
    else if (forwardedRef) forwardedRef.current = node;
  };

  const resize = React.useCallback(() => {
    const el = innerRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, []);

  React.useLayoutEffect(() => {
    resize();
  }, [value, resize]);

  return (
    <textarea
      ref={setRef}
      value={value}
      onChange={(e) => {
        onChange?.(e);
        resize();
      }}
      rows={1}
      className={cn(
        "w-full resize-none overflow-hidden bg-transparent outline-none",
        "rounded-sm focus:bg-accent/40 focus:ring-1 focus:ring-ring",
        className
      )}
      {...props}
    />
  );
});
AutoTextarea.displayName = "AutoTextarea";
