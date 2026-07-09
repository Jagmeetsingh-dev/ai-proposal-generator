"use client";

import Link from "next/link";
import { ArrowUpRight, FileCheck2, FileText, Receipt, Scale } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import type { GeneratedDocumentsData } from "@/lib/chat/generation";
import { PIPELINE_DOC_TYPES } from "@/lib/templates/registry";

const DOC_ICONS: Record<string, LucideIcon> = {
  proposal: FileText,
  sow: FileCheck2,
  contract: Scale,
  invoice: Receipt,
};

// Cards linking a generation turn to its documents: pipeline docs open the
// project workspace, standalone template docs open their reading view.
export function DocumentCards({ data }: { data: GeneratedDocumentsData }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {data.documents.map((doc) => {
        const Icon = DOC_ICONS[doc.docType] ?? FileText;
        return (
          <Link
            key={doc.id}
            href={
              PIPELINE_DOC_TYPES.has(doc.docType)
                ? `/project/${data.projectId}`
                : `/document/${doc.id}`
            }
            className="group flex items-center gap-3 rounded-xl border bg-card p-3.5 shadow-soft transition-colors hover:bg-accent"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
              <Icon className="h-[18px] w-[18px] text-primary" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">
                {doc.title}
              </span>
              <span className="block text-xs capitalize text-muted-foreground">
                {doc.docType === "sow"
                  ? "Scope of Work"
                  : doc.docType.replace(/-/g, " ")}
              </span>
            </span>
            <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
          </Link>
        );
      })}
    </div>
  );
}
