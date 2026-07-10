// Document access layer. Documents live as first-class `Document` rows:
// reads go through `getPipelineDocs`, writes through `upsertPipelineDoc`.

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

export async function getPipelineDocs(projectId: string): Promise<PipelineDocs> {
  const rows = await prisma.document.findMany({
    where: { projectId, docType: { in: [...DOC_TYPES] } },
    orderBy: { updatedAt: "asc" },
  });

  // Last write wins if a type somehow has more than one row.
  const byType = new Map<string, (typeof rows)[number]>();
  for (const row of rows) byType.set(row.docType, row);

  const pick = <T>(docType: DocType): T | null => {
    const row = byType.get(docType);
    return row ? asJson<T>(row.content) : null;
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
