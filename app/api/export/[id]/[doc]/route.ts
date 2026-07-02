import { NextResponse } from "next/server";

import * as Sentry from "@sentry/nextjs";

import { getProject } from "@/lib/project";
import { requireProjectAccess } from "@/lib/guard";
import { renderDocPdf, renderAllPdf } from "@/lib/pdf/render";
import { DOC_TYPES, DOC_LABELS, type DocType } from "@/lib/constants";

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
  if (!isAll && !DOC_TYPES.includes(docParam as DocType)) {
    return NextResponse.json(
      { error: "Unknown document type." },
      { status: 400 }
    );
  }

  try {
    const pdf = isAll
      ? await renderAllPdf(project)
      : await renderDocPdf(project, docParam as DocType);

    const base = slug(project.plan?.projectTitle ?? project.clientName);
    const name = isAll
      ? `${base}-all-documents.pdf`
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
