"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/format";
import { AutoTextarea } from "@/components/ui/auto-textarea";
import type { Section } from "@/lib/validation/documents";

// Paper-like surface that all document views sit on.
export function DocPaper({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl rounded-lg border bg-card shadow-sm">
      <div className="px-8 py-10 font-serif sm:px-12 sm:py-12">{children}</div>
    </div>
  );
}

// Letterhead: provider (+ optional logo) on the left, client + date on the right.
export function DocLetterhead({
  businessName,
  logo,
  rightLabel,
  rightValue,
  meta,
}: {
  businessName: string;
  logo?: string | null;
  rightLabel: string;
  rightValue: string;
  meta?: { label: string; value: string }[];
}) {
  return (
    <header className="mb-10 flex items-start justify-between border-b pb-6">
      <div className="flex items-center gap-3">
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logo}
            alt=""
            className="h-12 w-12 rounded object-contain"
          />
        ) : null}
        <div>
          <div className="font-sans text-lg font-semibold tracking-tight">
            {businessName}
          </div>
        </div>
      </div>
      <div className="text-right font-sans text-sm">
        <div className="text-muted-foreground">{rightLabel}</div>
        <div className="font-medium">{rightValue}</div>
        {meta?.map((m) => (
          <div key={m.label} className="mt-2 text-muted-foreground">
            {m.label}:{" "}
            <span className="font-medium text-foreground">{m.value}</span>
          </div>
        ))}
      </div>
    </header>
  );
}

export function DocTitle({ children }: { children: React.ReactNode }) {
  return (
    <h1 className="mb-8 font-sans text-2xl font-semibold tracking-tight text-foreground">
      {children}
    </h1>
  );
}

// An editable narrative section (heading + body). Looks like document text;
// reveals an editing affordance on focus.
export function EditableSection({
  section,
  onChange,
}: {
  section: Section;
  onChange: (next: Section) => void;
}) {
  return (
    <section className="mb-7">
      <input
        value={section.heading}
        onChange={(e) => onChange({ ...section, heading: e.target.value })}
        className="mb-1.5 w-full rounded-sm bg-transparent font-sans text-base font-semibold tracking-tight text-foreground outline-none focus:bg-accent/40 focus:ring-1 focus:ring-ring"
      />
      <AutoTextarea
        value={section.body}
        onChange={(e) => onChange({ ...section, body: e.target.value })}
        className="text-[15px] leading-relaxed text-foreground/90"
      />
    </section>
  );
}

export function SectionList({
  sections,
  onChange,
}: {
  sections: Section[];
  onChange: (sections: Section[]) => void;
}) {
  return (
    <>
      {sections.map((s, i) => (
        <EditableSection
          key={s.id}
          section={s}
          onChange={(next) => {
            const copy = sections.slice();
            copy[i] = next;
            onChange(copy);
          }}
        />
      ))}
    </>
  );
}

// A simple editable list (used for exclusions / assumptions).
export function EditableList({
  items,
  onChange,
  placeholder,
}: {
  items: string[];
  onChange: (items: string[]) => void;
  placeholder?: string;
}) {
  return (
    <ul className="space-y-1.5">
      {items.map((item, i) => (
        <li key={i} className="flex items-start gap-2">
          <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-foreground/50" />
          <AutoTextarea
            value={item}
            placeholder={placeholder}
            onChange={(e) => {
              const copy = items.slice();
              copy[i] = e.target.value;
              onChange(copy);
            }}
            className="font-sans text-[15px] leading-relaxed text-foreground/90"
          />
        </li>
      ))}
    </ul>
  );
}

export function DocSectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-3 mt-8 font-sans text-base font-semibold tracking-tight text-foreground">
      {children}
    </h2>
  );
}

// Shared table primitives styled for documents.
export function DocTable({
  head,
  children,
  className,
}: {
  head: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <table
      className={cn(
        "w-full border-collapse font-sans text-sm",
        className
      )}
    >
      <thead>{head}</thead>
      <tbody>{children}</tbody>
    </table>
  );
}

export function formatDateSafe(value: string) {
  return formatDate(value);
}
