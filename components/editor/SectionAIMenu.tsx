"use client";

import * as React from "react";
import {
  Briefcase,
  Check,
  Languages,
  Loader2,
  Minimize2,
  Maximize2,
  RefreshCw,
  Scale,
  Smile,
  Sparkles,
  SpellCheck,
  Wand2,
  X,
} from "lucide-react";
import { toast } from "sonner";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Markdown } from "@/components/chat/Markdown";
import type { TransformRequest } from "@/lib/ai/transforms";

const LANGUAGES = ["Spanish", "French", "German", "Hindi", "Arabic"];

/*
  Per-section AI actions. The result is previewed and only applied on Accept;
  before applying, the document's current server content is snapshotted as an
  "ai_action" version (when the document row id is known).
*/
export function SectionAIMenu({
  text,
  heading,
  docType,
  docId,
  onApply,
}: {
  text: string;
  heading?: string;
  docType?: string;
  docId?: string | null;
  onApply: (next: string) => void;
}) {
  const [busy, setBusy] = React.useState(false);
  const [preview, setPreview] = React.useState<{
    label: string;
    text: string;
  } | null>(null);

  const run = async (
    label: string,
    req: Omit<TransformRequest, "text" | "docType" | "heading">
  ) => {
    if (busy) return;
    if (!text.trim()) {
      toast.error("This section is empty.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/ai/transform", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...req, text, docType, heading }),
      });
      const data = (await res.json().catch(() => null)) as {
        text?: string;
        error?: string;
      } | null;
      if (!res.ok || !data?.text) {
        toast.error(data?.error ?? "The AI action failed. Try again.");
        return;
      }
      setPreview({ label, text: data.text });
    } finally {
      setBusy(false);
    }
  };

  const accept = async () => {
    if (!preview) return;
    // Snapshot the pre-AI state so the change is one click from reversible.
    if (docId) {
      await fetch(`/api/document/${docId}/versions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cause: "ai_action" }),
      }).catch(() => undefined);
    }
    onApply(preview.text);
    setPreview(null);
    toast.success(`${preview.label} applied`);
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={`AI actions for ${heading || "section"}`}
            className="rounded-md border bg-card p-1.5 font-sans text-muted-foreground opacity-0 shadow-soft transition-opacity hover:text-primary focus:opacity-100 group-hover/section:opacity-100 data-[state=open]:opacity-100"
          >
            {busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="font-sans">
          <DropdownMenuItem onSelect={() => void run("Rewrite", { action: "rewrite" })}>
            <Wand2 /> Rewrite
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void run("Shorten", { action: "shorten" })}>
            <Minimize2 /> Shorten
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void run("Expand", { action: "expand" })}>
            <Maximize2 /> Expand
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void run("Grammar fix", { action: "grammar" })}>
            <SpellCheck /> Fix grammar
          </DropdownMenuItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <Briefcase /> Change tone
            </DropdownMenuSubTrigger>
            <DropdownMenuPortal>
              <DropdownMenuSubContent className="font-sans">
                <DropdownMenuItem
                  onSelect={() =>
                    void run("Professional tone", { action: "tone", tone: "professional" })
                  }
                >
                  <Briefcase /> Professional
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() =>
                    void run("Friendly tone", { action: "tone", tone: "friendly" })
                  }
                >
                  <Smile /> Friendly
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() =>
                    void run("Legal tone", { action: "tone", tone: "legal" })
                  }
                >
                  <Scale /> Legal
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() =>
                    void run("Executive tone", { action: "tone", tone: "executive" })
                  }
                >
                  <Briefcase /> Executive
                </DropdownMenuItem>
              </DropdownMenuSubContent>
            </DropdownMenuPortal>
          </DropdownMenuSub>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <Languages /> Translate
            </DropdownMenuSubTrigger>
            <DropdownMenuPortal>
              <DropdownMenuSubContent className="font-sans">
                {LANGUAGES.map((language) => (
                  <DropdownMenuItem
                    key={language}
                    onSelect={() =>
                      void run(`Translated to ${language}`, {
                        action: "translate",
                        language,
                      })
                    }
                  >
                    {language}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuPortal>
          </DropdownMenuSub>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={() => void run("Regenerated section", { action: "regenerate" })}
          >
            <RefreshCw /> Regenerate section
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={!!preview} onOpenChange={(open) => !open && setPreview(null)}>
        <DialogContent className="max-w-2xl font-sans">
          <DialogHeader>
            <DialogTitle>{preview?.label}</DialogTitle>
            <DialogDescription>
              {heading ? `Preview for “${heading}”. ` : ""}Nothing changes until
              you accept.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-80 overflow-y-auto rounded-lg border bg-secondary/50 p-4">
            {preview && <Markdown>{preview.text}</Markdown>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPreview(null)}>
              <X /> Discard
            </Button>
            <Button onClick={() => void accept()}>
              <Check /> Accept
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
