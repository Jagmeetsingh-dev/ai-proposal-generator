import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma, toJson } from "@/lib/db";
import { requireDocumentAccess } from "@/lib/guard";

// Version history (metadata only — content stays server-side until restore).
export async function GET(
  _req: Request,
  { params }: { params: { docId: string } }
) {
  const guard = await requireDocumentAccess(params.docId, "project:read");
  if (!guard.ok) return guard.response;

  const items = await prisma.version.findMany({
    where: { documentId: params.docId },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      cause: true,
      label: true,
      createdAt: true,
      createdById: true,
    },
  });

  return NextResponse.json({ items });
}

const createSchema = z.object({
  cause: z.enum(["manual", "ai_action"]).default("manual"),
  label: z.string().trim().max(60).optional(),
});

// Snapshot the document's CURRENT content as a new version.
export async function POST(
  req: Request,
  { params }: { params: { docId: string } }
) {
  const guard = await requireDocumentAccess(params.docId, "document:edit");
  if (!guard.ok) return guard.response;

  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    // Empty body → defaults.
  }
  const parsed = createSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const document = await prisma.document.findUnique({
    where: { id: params.docId },
    select: { content: true },
  });
  if (!document) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const version = await prisma.version.create({
    data: {
      documentId: params.docId,
      content: toJson(document.content),
      cause: parsed.data.cause,
      label: parsed.data.label,
      createdById: guard.userId,
    },
    select: { id: true },
  });

  return NextResponse.json({ id: version.id }, { status: 201 });
}
