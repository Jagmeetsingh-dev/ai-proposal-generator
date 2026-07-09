"use client";

import { Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const FORMATS = [
  { key: "pdf", label: "PDF" },
  { key: "docx", label: "Word (.docx)" },
  { key: "md", label: "Markdown" },
  { key: "html", label: "HTML" },
  { key: "txt", label: "Plain text" },
] as const;

// Format picker for one export target (a document, or "all").
export function ExportMenu({
  projectId,
  doc,
  label = "Export",
}: {
  projectId: string;
  /* docType for pipeline docs, Document row id for template docs, or "all" */
  doc: string;
  label?: string;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm">
          <Download /> {label}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="font-sans">
        {FORMATS.map((format) => (
          <DropdownMenuItem key={format.key} asChild>
            <a
              href={`/api/export/${projectId}/${doc}?format=${format.key}`}
              target="_blank"
              rel="noreferrer"
            >
              {format.label}
            </a>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
