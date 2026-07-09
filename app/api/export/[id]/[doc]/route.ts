import { NextResponse } from "next/server";

import * as Sentry from "@sentry/nextjs";

import { prisma, asJson } from "@/lib/db";
import { getProject, type LoadedProject } from "@/lib/project";
import { requireProjectAccess } from "@/lib/guard";
import { checkQuota, recordUsage } from "@/lib/billing/quota";
import {
  renderDocPdf,
  renderAllPdf,
  renderGenericDocPdf,
} from "@/lib/pdf/render";
import { buildExportModel, type ExportBlock } from "@/lib/export/model";
import { renderMarkdown } from "@/lib/export/markdown";
import { renderHtml } from "@/lib/export/html";
import { renderText } from "@/lib/export/text";
import { renderDocx } from "@/lib/export/docx";
import { DOC_TYPES, DOC_LABELS, type DocType } from "@/lib/constants";
import type { QuotationDoc, SimpleDoc } from "@/lib/validation/documents";

// react-pdf needs the Node runtime.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FORMATS = ["pdf", "docx", "md", "html", "txt"] as const;
type ExportFormat = (typeof FORMATS)[number];

const MIME: Record<ExportFormat, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  md: "text/markdown; charset=utf-8",
  html: "text/html; charset=utf-8",
  txt: "text/plain; charset=utf-8",
};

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
  req: Request,
  { params }: { params: { id: string; doc: string } }
) {
  const guard = await requireProjectAccess(params.id, "project:read");
  if (!guard.ok) return guard.response;

  const quota = await checkQuota(guard.orgId, "export");
  if (!quota.allowed) {
    return NextResponse.json(
      {
        error: "Monthly export limit reached.",
        code: "quota_exceeded",
        meter: quota.meter,
      },
      { status: 402 }
    );
  }

  const project = await getProject(params.id);
  if (!project) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const formatParam = new URL(req.url).searchParams.get("format") ?? "pdf";
  if (!FORMATS.includes(formatParam as ExportFormat)) {
    return NextResponse.json({ error: "Unknown format." }, { status: 400 });
  }
  const format = formatParam as ExportFormat;

  const docParam = params.doc;
  const isAll = docParam === "all";
  const isPipelineType = DOC_TYPES.includes(docParam as DocType);

  // Anything else is treated as a Document row id (standalone template docs),
  // still scoped to this project — cross-project ids read as "not found".
  let generic: {
    id: string;
    doc: SimpleDoc | QuotationDoc;
    docType: string;
  } | null = null;
  if (!isAll && !isPipelineType) {
    const row = await prisma.document.findFirst({
      where: { id: docParam, projectId: params.id },
      select: { id: true, docType: true, content: true },
    });
    const content = row ? asJson<SimpleDoc | QuotationDoc>(row.content) : null;
    if (!row || !content) {
      return NextResponse.json({ error: "Not found." }, { status: 404 });
    }
    generic = { id: row.id, doc: content, docType: row.docType };
  }

  const base = slug(project.plan?.projectTitle ?? project.clientName);
  const stem = isAll
    ? `${base}-all-documents`
    : generic
      ? slug(generic.doc.title)
      : `${base}-${slug(DOC_LABELS[docParam as DocType])}`;
  const name = `${stem}.${format}`;

  try {
    let payload: Buffer | string;

    if (format === "pdf") {
      payload = isAll
        ? await renderAllPdf(project)
        : generic
          ? await renderGenericDocPdf({
              doc: generic.doc,
              businessName: project.businessName,
              clientName: project.clientName,
              logo: project.logo,
              docLabel: generic.docType.replace(/-/g, " "),
            })
          : await renderDocPdf(project, docParam as DocType);
    } else {
      const blocks = collectBlocks(project, isAll, docParam, generic);
      if (!blocks) {
        return NextResponse.json(
          { error: "This document hasn't been generated yet." },
          { status: 404 }
        );
      }
      if (format === "md") payload = renderMarkdown(blocks);
      else if (format === "html") payload = renderHtml(blocks, stem);
      else if (format === "txt") payload = renderText(blocks);
      else payload = await renderDocx(blocks);
    }

    // Export history + metering are best-effort — never block the download.
    void prisma.export
      .create({
        data: {
          organizationId: guard.orgId,
          projectId: params.id,
          documentId: generic?.id ?? null,
          format,
          scope: isAll ? "project" : "document",
          fileName: name,
          createdById: guard.userId,
        },
      })
      .catch(() => undefined);
    void recordUsage(guard.orgId, guard.userId, "export", 1, {
      projectId: params.id,
      format,
    });

    const body =
      typeof payload === "string" ? payload : new Uint8Array(payload);
    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": MIME[format],
        "Content-Disposition": `${format === "pdf" ? "inline" : "attachment"}; filename="${name}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("[export] failed:", err);
    Sentry.captureException(err);
    return NextResponse.json(
      { error: "Failed to render the export." },
      { status: 500 }
    );
  }
}

function collectBlocks(
  project: LoadedProject,
  isAll: boolean,
  docParam: string,
  generic: { doc: SimpleDoc | QuotationDoc; docType: string } | null
): ExportBlock[] | null {
  if (generic) return buildExportModel(generic.docType, generic.doc);
  if (isAll) {
    const blocks = DOC_TYPES.flatMap((t) =>
      project[t] ? buildExportModel(t, project[t]) : []
    );
    return blocks.length > 0 ? blocks : null;
  }
  const doc = project[docParam as DocType];
  return doc ? buildExportModel(docParam, doc) : null;
}
