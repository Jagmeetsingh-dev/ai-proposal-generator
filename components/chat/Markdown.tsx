"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

// Token-styled markdown for assistant turns: comfortable prose, elegant code
// blocks, and real tables.
export function Markdown({ children }: { children: string }) {
  return (
    <div className="text-[15px] leading-relaxed [&>*+*]:mt-3">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: (props) => (
            <h1 className="mt-6 text-xl font-semibold tracking-tight" {...props} />
          ),
          h2: (props) => (
            <h2 className="mt-5 text-lg font-semibold tracking-tight" {...props} />
          ),
          h3: (props) => (
            <h3 className="mt-4 text-base font-semibold" {...props} />
          ),
          ul: (props) => (
            <ul className="list-disc space-y-1 pl-5" {...props} />
          ),
          ol: (props) => (
            <ol className="list-decimal space-y-1 pl-5" {...props} />
          ),
          a: (props) => (
            <a
              className="font-medium text-primary underline underline-offset-4"
              target="_blank"
              rel="noreferrer"
              {...props}
            />
          ),
          blockquote: (props) => (
            <blockquote
              className="border-l-2 border-border pl-4 text-muted-foreground"
              {...props}
            />
          ),
          code: ({ className, children, ...props }) => {
            const isBlock = /language-/.test(className ?? "");
            if (!isBlock) {
              return (
                <code
                  className="rounded bg-muted px-1.5 py-0.5 font-mono text-[13px]"
                  {...props}
                >
                  {children}
                </code>
              );
            }
            return (
              <code className={`font-mono text-[13px] ${className}`} {...props}>
                {children}
              </code>
            );
          },
          pre: (props) => (
            <pre
              className="overflow-x-auto rounded-lg border bg-muted p-4"
              {...props}
            />
          ),
          table: (props) => (
            <div className="overflow-x-auto">
              <table
                className="w-full border-collapse text-sm [&_td]:border [&_td]:px-3 [&_td]:py-1.5 [&_th]:border [&_th]:bg-secondary [&_th]:px-3 [&_th]:py-1.5 [&_th]:text-left [&_th]:font-medium"
                {...props}
              />
            </div>
          ),
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
