"use client";

import * as React from "react";
import { formatDistanceToNow } from "date-fns";
import { History, Loader2, RotateCcw } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

interface VersionItem {
  id: string;
  cause: string;
  label: string | null;
  createdAt: string;
}

const CAUSE_LABELS: Record<string, string> = {
  generate: "Generated",
  autosave: "Autosave",
  ai_action: "Before AI edit",
  manual: "Saved version",
  restore: "Before restore",
};

export function VersionHistorySheet({
  docId,
  docLabel,
  onRestored,
}: {
  docId: string;
  docLabel: string;
  /* Receives the restored document content */
  onRestored: (content: unknown) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [items, setItems] = React.useState<VersionItem[] | null>(null);
  const [restoring, setRestoring] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setItems(null);
    void fetch(`/api/document/${docId}/versions`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { items: VersionItem[] } | null) => {
        setItems(data?.items ?? []);
      });
  }, [open, docId]);

  const restore = async (versionId: string) => {
    setRestoring(versionId);
    try {
      const res = await fetch(
        `/api/document/${docId}/versions/${versionId}/restore`,
        { method: "POST" }
      );
      const data = (await res.json().catch(() => null)) as {
        content?: unknown;
        error?: string;
      } | null;
      if (!res.ok || data?.content === undefined) {
        toast.error(data?.error ?? "Restore failed.");
        return;
      }
      onRestored(data.content);
      setOpen(false);
      toast.success("Version restored");
    } finally {
      setRestoring(null);
    }
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="sm">
          <History /> History
        </Button>
      </SheetTrigger>
      <SheetContent className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Version history</SheetTitle>
          <SheetDescription>
            {docLabel} — restoring snapshots the current state first, so
            nothing is ever lost.
          </SheetDescription>
        </SheetHeader>

        <div className="mt-6 space-y-2">
          {items === null ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading…
            </div>
          ) : items.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No versions yet. Versions are cut on generation, before AI
              edits, and periodically while you edit.
            </p>
          ) : (
            items.map((version, index) => (
              <div
                key={version.id}
                className="flex items-center justify-between gap-3 rounded-lg border bg-card p-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-[10px]">
                      {CAUSE_LABELS[version.cause] ?? version.cause}
                    </Badge>
                    {index === 0 && (
                      <span className="text-[10px] text-muted-foreground">
                        Latest snapshot
                      </span>
                    )}
                  </div>
                  <p className="mt-1 truncate text-xs text-muted-foreground">
                    {version.label ??
                      formatDistanceToNow(new Date(version.createdAt), {
                        addSuffix: true,
                      })}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void restore(version.id)}
                  disabled={restoring !== null}
                >
                  {restoring === version.id ? (
                    <Loader2 className="animate-spin" />
                  ) : (
                    <RotateCcw />
                  )}
                  Restore
                </Button>
              </div>
            ))
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
