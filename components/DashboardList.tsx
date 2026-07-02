"use client";

import * as React from "react";
import Link from "next/link";
import { Search, Loader2, Plus, FileText } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";

interface Item {
  id: string;
  businessName: string;
  clientName: string;
  status: string;
  createdAt: string;
}

const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "draft", label: "Draft" },
  { value: "generated", label: "Generated" },
  { value: "finalized", label: "Finalized" },
];

function statusVariant(status: string) {
  return status === "finalized"
    ? "success"
    : status === "generated"
      ? "default"
      : "outline";
}

export function DashboardList() {
  const [q, setQ] = React.useState("");
  const [status, setStatus] = React.useState("");
  const [items, setItems] = React.useState<Item[]>([]);
  const [cursor, setCursor] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(
    async (opts: { cursor?: string | null; reset: boolean }) => {
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      if (status) params.set("status", status);
      if (opts.cursor) params.set("cursor", opts.cursor);
      if (opts.reset) setLoading(true);
      else setLoadingMore(true);
      setError(null);
      try {
        const res = await fetch(`/api/projects?${params.toString()}`);
        if (!res.ok) throw new Error("Failed to load proposals.");
        const data = await res.json();
        setItems((prev) => (opts.reset ? data.items : [...prev, ...data.items]));
        setCursor(data.nextCursor);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load proposals.");
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [q, status]
  );

  // Debounced reload whenever the search text or status filter changes.
  React.useEffect(() => {
    const t = setTimeout(() => load({ reset: true }), 250);
    return () => clearTimeout(t);
  }, [q, status, load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 items-center gap-2">
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by client or business…"
              className="pl-8"
            />
          </div>
          <NativeSelect
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="w-40"
          >
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </NativeSelect>
        </div>
        <Link href="/new">
          <Button size="sm">
            <Plus className="h-4 w-4" /> New proposal
          </Button>
        </Link>
      </div>

      {error && (
        <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed py-16 text-center">
          <FileText className="h-8 w-8 text-muted-foreground" />
          <div>
            <p className="text-sm font-medium">
              {q || status ? "No matching proposals" : "No proposals yet"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {q || status
                ? "Try a different search or filter."
                : "Create your first proposal to get started."}
            </p>
          </div>
          {!q && !status && (
            <Link href="/new">
              <Button size="sm" className="mt-1">
                <Plus className="h-4 w-4" /> New proposal
              </Button>
            </Link>
          )}
        </div>
      ) : (
        <ul className="divide-y rounded-lg border">
          {items.map((p) => (
            <li key={p.id}>
              <Link
                href={`/project/${p.id}`}
                className="flex items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-accent"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">
                    {p.clientName}
                  </div>
                  <div className="truncate text-xs text-muted-foreground">
                    {p.businessName}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="text-xs text-muted-foreground">
                    {new Date(p.createdAt).toLocaleDateString()}
                  </span>
                  <Badge
                    variant={statusVariant(p.status)}
                    className="capitalize"
                  >
                    {p.status}
                  </Badge>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {cursor && !loading && (
        <div className="flex justify-center">
          <Button
            variant="outline"
            size="sm"
            onClick={() => load({ cursor, reset: false })}
            disabled={loadingMore}
          >
            {loadingMore && <Loader2 className="h-4 w-4 animate-spin" />}
            Load more
          </Button>
        </div>
      )}
    </div>
  );
}
