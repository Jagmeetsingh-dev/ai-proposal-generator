import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/db";
import { getProject } from "@/lib/project";
import { upsertPipelineDoc } from "@/lib/documents";
import { requireProjectAccess } from "@/lib/guard";
import {
  proposalDocSchema,
  sowDocSchema,
  contractDocSchema,
  invoiceDocSchema,
  recomputeInvoicePricing,
} from "@/lib/validation/documents";
import { DOC_TYPES } from "@/lib/constants";

export async function GET(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const guard = await requireProjectAccess(params.id, "project:read");
  if (!guard.ok) return guard.response;

  const project = await getProject(params.id);
  if (!project) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  return NextResponse.json(project);
}

const docSchemas = {
  proposal: proposalDocSchema,
  sow: sowDocSchema,
  contract: contractDocSchema,
  invoice: invoiceDocSchema,
} as const;

const patchSchema = z.union([
  z.object({
    doc: z.enum(DOC_TYPES),
    content: z.unknown(),
  }),
  z.object({
    status: z.enum(["draft", "generated", "finalized"]),
  }),
]);

export async function PATCH(
  req: Request,
  { params }: { params: { id: string } }
) {
  const guard = await requireProjectAccess(params.id, "project:edit");
  if (!guard.ok) return guard.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  // Status-only update.
  if ("status" in parsed.data) {
    await prisma.project.update({
      where: { id: params.id },
      data: { status: parsed.data.status },
    });
    return NextResponse.json({ ok: true });
  }

  // Document update.
  const { doc, content } = parsed.data;
  const docParsed = docSchemas[doc].safeParse(content);
  if (!docParsed.success) {
    return NextResponse.json(
      {
        error: "Invalid document content.",
        issues: docParsed.error.issues.map((i) => ({
          path: i.path.join("."),
          message: i.message,
        })),
      },
      { status: 400 }
    );
  }

  let toStore: unknown = docParsed.data;

  // For invoices, always recompute pricing from line items + tax rate so the
  // stored totals can never disagree with the line items.
  if (doc === "invoice") {
    const inv = docParsed.data as z.infer<typeof invoiceDocSchema>;
    inv.pricing = recomputeInvoicePricing(
      inv.lineItems,
      inv.pricing.taxRate,
      inv.pricing.currency
    );
    toStore = inv;
  }

  // Write-through to the Document table (lazy migration on first edit —
  // legacy Project columns are frozen and never written again).
  await upsertPipelineDoc({
    projectId: params.id,
    organizationId: guard.orgId,
    docType: doc,
    content: toStore as { title: string },
    versioning: { cause: "autosave", actorId: guard.userId },
  });

  return NextResponse.json({ ok: true });
}
