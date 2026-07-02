"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Download,
  Loader2,
  RefreshCw,
  Check,
  CircleAlert,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { DOC_TYPES, DOC_LABELS, type DocType } from "@/lib/constants";
import type { LoadedProject } from "@/lib/project";
import type {
  ProposalDoc,
  SowDoc,
  ContractDoc,
  InvoiceDoc,
} from "@/lib/validation/documents";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ProposalView } from "./ProposalView";
import { SowView } from "./SowView";
import { ContractView } from "./ContractView";
import { InvoiceView } from "./InvoiceView";

interface Docs {
  proposal: ProposalDoc | null;
  sow: SowDoc | null;
  contract: ContractDoc | null;
  invoice: InvoiceDoc | null;
}

export function ProjectWorkspace({
  project,
  canEdit = true,
}: {
  project: LoadedProject;
  canEdit?: boolean;
}) {
  const [docs, setDocs] = React.useState<Docs>({
    proposal: project.proposal,
    sow: project.sow,
    contract: project.contract,
    invoice: project.invoice,
  });
  const [dirty, setDirty] = React.useState<Record<DocType, boolean>>({
    proposal: false,
    sow: false,
    contract: false,
    invoice: false,
  });
  const [saving, setSaving] = React.useState(false);
  const [savedAt, setSavedAt] = React.useState<number | null>(null);
  const [regenerating, setRegenerating] = React.useState<DocType | null>(null);
  const [status, setStatus] = React.useState(project.status);
  const [error, setError] = React.useState<string | null>(null);

  const anyDirty = Object.values(dirty).some(Boolean);

  function update<K extends DocType>(doc: K, value: Docs[K]) {
    setDocs((d) => ({ ...d, [doc]: value }));
    setDirty((d) => ({ ...d, [doc]: true }));
    setSavedAt(null);
  }

  async function saveAll() {
    setSaving(true);
    setError(null);
    try {
      const toSave = DOC_TYPES.filter((t) => dirty[t] && docs[t]);
      await Promise.all(
        toSave.map((t) =>
          fetch(`/api/project/${project.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ doc: t, content: docs[t] }),
          }).then((r) => {
            if (!r.ok) throw new Error(`Failed to save ${DOC_LABELS[t]}.`);
          })
        )
      );
      setDirty({
        proposal: false,
        sow: false,
        contract: false,
        invoice: false,
      });
      setSavedAt(Date.now());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  async function regenerate(doc: DocType) {
    setRegenerating(doc);
    setError(null);
    try {
      const res = await fetch(`/api/project/${project.id}/regenerate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ doc }),
      });
      if (!res.ok) {
        const p = await res.json().catch(() => ({}));
        throw new Error(p?.error ?? "Regeneration failed.");
      }
      const { content } = await res.json();
      setDocs((d) => ({ ...d, [doc]: content }));
      setDirty((d) => ({ ...d, [doc]: false }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Regeneration failed.");
    } finally {
      setRegenerating(null);
    }
  }

  async function toggleFinalized() {
    const next = status === "finalized" ? "generated" : "finalized";
    setStatus(next);
    await fetch(`/api/project/${project.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    }).catch(() => undefined);
  }

  const statusVariant =
    status === "finalized" ? "success" : status === "generated" ? "default" : "outline";

  return (
    <div className="min-h-screen pb-28">
      <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              className="text-muted-foreground hover:text-foreground"
              aria-label="Home"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold tracking-tight">
                {project.plan?.projectTitle ?? "Project"}
              </div>
              <div className="truncate text-xs text-muted-foreground">
                {project.businessName} → {project.clientName}
              </div>
            </div>
            <Badge variant={statusVariant} className="ml-1 capitalize">
              {status}
            </Badge>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {!canEdit && (
              <span className="text-xs text-muted-foreground">Read-only</span>
            )}
            {canEdit && (
              <Button variant="outline" size="sm" onClick={toggleFinalized}>
                {status === "finalized" ? "Reopen" : "Mark finalized"}
              </Button>
            )}
            <a href={`/api/export/${project.id}/all`} target="_blank" rel="noreferrer">
              <Button variant="outline" size="sm">
                <Download className="h-4 w-4" /> Export all
              </Button>
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        {error && (
          <div className="mb-4 flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
            <CircleAlert className="h-4 w-4 shrink-0" /> {error}
          </div>
        )}

        <Tabs defaultValue="proposal">
          <TabsList>
            {DOC_TYPES.map((t) => (
              <TabsTrigger key={t} value={t} className="relative">
                {DOC_LABELS[t]}
                {dirty[t] && (
                  <span className="ml-1.5 h-1.5 w-1.5 rounded-full bg-warning" />
                )}
              </TabsTrigger>
            ))}
          </TabsList>

          {DOC_TYPES.map((t) => (
            <TabsContent key={t} value={t}>
              <div className="mb-4 flex items-center justify-end gap-2">
                {canEdit && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => regenerate(t)}
                    disabled={regenerating !== null}
                  >
                    {regenerating === t ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <RefreshCw className="h-4 w-4" />
                    )}
                    Regenerate
                  </Button>
                )}
                <a
                  href={`/api/export/${project.id}/${t}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Button variant="outline" size="sm">
                    <Download className="h-4 w-4" /> Export PDF
                  </Button>
                </a>
              </div>

              <DocPanel
                type={t}
                docs={docs}
                project={project}
                update={canEdit ? update : () => {}}
              />
            </TabsContent>
          ))}
        </Tabs>
      </main>

      {canEdit && (anyDirty || savedAt) && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3">
            <div className="text-sm text-muted-foreground">
              {anyDirty ? (
                <span className="flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-warning" />
                  Unsaved changes
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-success">
                  <Check className="h-3.5 w-3.5" /> All changes saved
                </span>
              )}
            </div>
            <Button onClick={saveAll} disabled={!anyDirty || saving} size="sm">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {saving ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function DocPanel({
  type,
  docs,
  project,
  update,
}: {
  type: DocType;
  docs: Docs;
  project: LoadedProject;
  update: <K extends DocType>(doc: K, value: Docs[K]) => void;
}) {
  if (type === "proposal" && docs.proposal) {
    return (
      <ProposalView
        doc={docs.proposal}
        businessName={project.businessName}
        clientName={project.clientName}
        logo={project.logo}
        onChange={(d) => update("proposal", d)}
      />
    );
  }
  if (type === "sow" && docs.sow) {
    return (
      <SowView
        doc={docs.sow}
        businessName={project.businessName}
        clientName={project.clientName}
        logo={project.logo}
        onChange={(d) => update("sow", d)}
      />
    );
  }
  if (type === "contract" && docs.contract) {
    return (
      <ContractView
        doc={docs.contract}
        businessName={project.businessName}
        logo={project.logo}
        onChange={(d) => update("contract", d)}
      />
    );
  }
  if (type === "invoice" && docs.invoice) {
    return (
      <InvoiceView
        doc={docs.invoice}
        logo={project.logo}
        onChange={(d) => update("invoice", d)}
      />
    );
  }
  return (
    <p className="py-12 text-center text-sm text-muted-foreground">
      This document hasn&apos;t been generated yet.
    </p>
  );
}
