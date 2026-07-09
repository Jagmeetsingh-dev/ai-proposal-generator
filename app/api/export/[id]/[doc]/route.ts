import { NextResponse } from "next/server";

import * as Sentry from "@sentry/nextjs";

import { prisma, asJson } from "@/lib/db";
import { getProject } from "@/lib/project";
import { requireProjectAccess } from "@/lib/guard";
import {
  renderDocPdf,
  renderAllPdf,
  renderGenericDocPdf,
} from "@/lib/pdf/render";
import { DOC_TYPES, DOC_LABELS, type DocType } from "@/lib/constants";
import type { QuotationDoc, SimpleDoc } from "@/lib/validation/documents";

// react-pdf needs the Node runtime.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function slug(s: string): string {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "document"
  );
}

export async function GET(
  _req: Request,
  { params }: { params: { id: string; doc: string } }
) {
  const guard = await requireProjectAccess(params.id, "project:read");
  if (!guard.ok) return guard.response;

  const project = await getProject(params.id);
  if (!project) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const docParam = params.doc;
  const isAll = docParam === "all";
  const isPipelineType = DOC_TYPES.includes(docParam as DocType);

  // Anything else is treated as a Document row id (standalone template docs),
  // still scoped to this project — cross-project ids read as "not found".
  let generic: { doc: SimpleDoc | QuotationDoc; label: string } | null = null;
  if (!isAll && !isPipelineType) {
    const row = await prisma.document.findFirst({
      where: { id: docParam, projectId: params.id },
      select: { docType: true, content: true },
    });
    const content = row ? asJson<SimpleDoc | QuotationDoc>(row.content) : null;
    if (!row || !content) {
      return NextResponse.json({ error: "Not found." }, { status: 404 });
    }
    generic = { doc: content, label: row.docType.replace(/-/g, " ") };
  }

  try {
    const pdf = isAll
      ? await renderAllPdf(project)
      : generic
        ? await renderGenericDocPdf({
            doc: generic.doc,
            businessName: project.businessName,
            clientName: project.clientName,
            logo: project.logo,
            docLabel: generic.label,
          })
        : await renderDocPdf(project, docParam as DocType);

    const base = slug(project.plan?.projectTitle ?? project.clientName);
    const name = isAll
      ? `${base}-all-documents.pdf`
      : generic
        ? `${slug(generic.doc.title)}.pdf`
        : `${base}-${slug(DOC_LABELS[docParam as DocType])}.pdf`;

    return new NextResponse(new Uint8Array(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${name}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("[export] failed:", err);
    Sentry.captureException(err);
    return NextResponse.json(
      { error: "Failed to render PDF." },
      { status: 500 }
    );
  }
}
