// Document access layer — the compatibility linchpin of the workspace
// migration.
//
// Documents now live as first-class `Document` rows. Projects created before
// the migration still hold their documents in the legacy Project JSON columns
// (proposal/sow/contract/invoice), which are frozen as a read fallback until
// the backfill completes (scripts/backfill-documents.ts) and the columns are
// dropped at cutover.
//
// - Reads go through `getPipelineDocs`: Document rows win; a legacy column is
//   only consulted when no row exists for that docType.
// - Writes go through `upsertPipelineDoc`: always to a Document row (lazy
//   migration on first edit). Legacy columns are never written again.

import { prisma, asJson, toJson } from "@/lib/db";
import { DOC_TYPES, type DocType } from "@/lib/constants";
import type {
  ProposalDoc,
  SowDoc,
  ContractDoc,
  InvoiceDoc,
} from "@/lib/validation/documents";

export interface PipelineDocs {
  proposal: ProposalDoc | null;
  sow: SowDoc | null;
  contract: ContractDoc | null;
  invoice: InvoiceDoc | null;
}

interface LegacyDocColumns {
  id: string;
  proposal: unknown;
  sow: unknown;
  contract: unknown;
  invoice: unknown;
}

export async function getPipelineDocs(
  project: LegacyDocColumns
): Promise<PipelineDocs> {
  const rows = await prisma.document.findMany({
    where: { projectId: project.id, docType: { in: [...DOC_TYPES] } },
    orderBy: { updatedAt: "asc" },
  });

  // Last write wins if a type somehow has more than one row.
  const byType = new Map<string, (typeof rows)[number]>();
  for (const row of rows) byType.set(row.docType, row);

  const pick = <T>(docType: DocType): T | null => {
    const row = byType.get(docType);
    if (row) return asJson<T>(row.content);
    return (project[docType] as T | null | undefined) ?? null;
  };

  return {
    proposal: pick<ProposalDoc>("proposal"),
    sow: pick<SowDoc>("sow"),
    contract: pick<ContractDoc>("contract"),
    invoice: pick<InvoiceDoc>("invoice"),
  };
}

// Autosaves only cut a version when the last one is at least this old — one
// snapshot per editing session, not per keystroke burst.
const AUTOSAVE_VERSION_GAP_MS = 10 * 60 * 1000;

export interface DocVersioning {
  cause: "generate" | "autosave" | "ai_action" | "manual" | "restore";
  actorId: string;
}

// Each pipeline docType has (at most) one row per project. When `versioning`
// is provided, the PREVIOUS content is snapshotted as a Version before the
// update (throttled for autosaves).
export async function upsertPipelineDoc(opts: {
  projectId: string;
  organizationId: string;
  docType: DocType;
  content: { title: string };
  versioning?: DocVersioning;
}) {
  const { projectId, organizationId, docType, content, versioning } = opts;

  const existing = await prisma.document.findFirst({
    where: { projectId, docType },
    orderBy: { updatedAt: "desc" },
    select: { id: true, content: true },
  });

  if (existing) {
    if (versioning) {
      await maybeCutVersion(existing.id, existing.content, versioning);
    }
    return prisma.document.update({
      where: { id: existing.id },
      data: { title: content.title, content: toJson(content) },
    });
  }
  return prisma.document.create({
    data: {
      projectId,
      organizationId,
      docType,
      title: content.title,
      content: toJson(content),
    },
  });
}

async function maybeCutVersion(
  documentId: string,
  previousContent: unknown,
  versioning: DocVersioning
): Promise<void> {
  if (versioning.cause === "autosave") {
    const last = await prisma.version.findFirst({
      where: { documentId },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    });
    if (last && Date.now() - last.createdAt.getTime() < AUTOSAVE_VERSION_GAP_MS) {
      return;
    }
  }
  await prisma.version.create({
    data: {
      documentId,
      content: toJson(previousContent),
      cause: versioning.cause,
      createdById: versioning.actorId,
    },
  });
}
