import { NextResponse } from "next/server";

import { prisma, toJson } from "@/lib/db";
import { requireDocumentAccess } from "@/lib/guard";
import { recordAudit } from "@/lib/audit";

// Restore a version: the current content is snapshotted first (cause
// "restore"), so a restore is itself always undoable.
export async function POST(
  _req: Request,
  { params }: { params: { docId: string; versionId: string } }
) {
  const guard = await requireDocumentAccess(params.docId, "document:edit");
  if (!guard.ok) return guard.response;

  const [document, version] = await Promise.all([
    prisma.document.findUnique({
      where: { id: params.docId },
      select: { content: true },
    }),
    prisma.version.findFirst({
      where: { id: params.versionId, documentId: params.docId },
      select: { content: true },
    }),
  ]);
  if (!document || !version) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const restored = version.content as { title?: string } | null;

  await prisma.$transaction([
    prisma.version.create({
      data: {
        documentId: params.docId,
        content: toJson(document.content),
        cause: "restore",
        createdById: guard.userId,
      },
    }),
    prisma.document.update({
      where: { id: params.docId },
      data: {
        content: toJson(version.content),
        ...(restored?.title ? { title: restored.title } : {}),
      },
    }),
  ]);

  void recordAudit({
    orgId: guard.orgId,
    actorId: guard.userId,
    action: "document.restore",
    entityType: "document",
    entityId: params.docId,
    metadata: { versionId: params.versionId },
  });

  return NextResponse.json({ content: version.content });
}
