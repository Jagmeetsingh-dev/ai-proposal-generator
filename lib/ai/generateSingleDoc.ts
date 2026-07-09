// Single-document generation (NDA, quotation, letters, …).
//
// Same discipline as the 4-doc pipeline, in miniature: the model writes
// narrative sections only; any numbers (quotation line items) arrive as
// structured tool input from the conversation and totals are computed in
// code. Schema failures retry once with the errors fed back to the model.
import { completeJson } from "@/lib/ai/client";
import { prisma, toJson } from "@/lib/db";
import { recordUsage } from "@/lib/billing/quota";
import { recordAudit } from "@/lib/audit";
import { SINGLE_TEMPLATES } from "@/lib/templates/registry";
import {
  aiSectionsSchema,
  recomputeInvoicePricing,
  round2,
  type QuotationDoc,
  type Section,
  type SimpleDoc,
} from "@/lib/validation/documents";

export interface SingleDocRequest {
  templateKey: string;
  title: string;
  brief: string;
  businessName?: string;
  clientName?: string;
  currency?: string;
  taxRate?: number;
  lineItems?: { description: string; quantity: number; unitPrice: number }[];
}

// Deterministic section ids: stable React keys + section-targeted updates.
function reId(sections: Section[], prefix: string): Section[] {
  return sections.map((s, i) => ({ ...s, id: `${prefix}-${i + 1}` }));
}

const JSON_CONTRACT = `Respond with ONLY a JSON object of this exact shape:
{"sections": [{"id": "s1", "heading": "Section heading", "body": "Plain prose paragraphs separated by blank lines. No markdown."}]}`;

export async function generateSingleDocContent(
  req: SingleDocRequest
): Promise<SimpleDoc | QuotationDoc> {
  const def = SINGLE_TEMPLATES[req.templateKey];
  if (!def) throw new Error(`Unknown template: ${req.templateKey}`);

  const system = `${def.persona}

Structure the document with sections along these lines (adapt to the brief; skip sections with nothing to say):
${def.outline.map((o) => `- ${o}`).join("\n")}

${JSON_CONTRACT}`;

  const baseUser = [
    `DOCUMENT TITLE: ${req.title}`,
    req.businessName ? `FROM / PROVIDER: ${req.businessName}` : null,
    req.clientName ? `TO / COUNTERPARTY: ${req.clientName}` : null,
    `BRIEF (everything collected from the user):\n${req.brief}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  // Two attempts: schema errors from the first are fed back to the model.
  let sections: Section[] | null = null;
  let lastErrors: string[] = [];
  for (let attempt = 0; attempt < 2 && !sections; attempt++) {
    const user =
      attempt === 0
        ? baseUser
        : `${baseUser}\n\nYour previous attempt failed validation with these errors. Fix ALL of them and respond again with the complete JSON:\n${lastErrors
            .map((e) => `- ${e}`)
            .join("\n")}`;

    const raw = await completeJson<unknown>({ system, user, maxTokens: 5000 });
    const parsed = aiSectionsSchema.safeParse(raw);
    if (parsed.success) {
      sections = reId(parsed.data.sections, def.key);
    } else {
      lastErrors = parsed.error.issues.map(
        (i) => `${i.path.join(".")}: ${i.message}`
      );
    }
  }
  if (!sections) {
    throw new Error(
      `Could not produce a valid ${def.label}. Validation issues: ${lastErrors.join("; ")}`
    );
  }

  if (!def.financial) {
    return { title: req.title, sections };
  }

  const items = (req.lineItems ?? []).map((li) => ({
    description: li.description,
    quantity: li.quantity,
    unitPrice: li.unitPrice,
    total: round2(li.quantity * li.unitPrice),
  }));
  if (items.length === 0) {
    throw new Error(`${def.label} requires at least one line item.`);
  }

  return {
    title: req.title,
    sections,
    lineItems: items,
    pricing: recomputeInvoicePricing(
      items,
      req.taxRate ?? 0,
      req.currency ?? "USD"
    ),
  };
}

// Persist a generated single document inside a lightweight Project container
// (projects organize chats, documents, and exports — including standalone docs).
export async function createSingleDocProject(
  req: SingleDocRequest,
  content: SimpleDoc | QuotationDoc,
  ctx: { orgId: string; userId: string }
): Promise<{ projectId: string; documentId: string }> {
  await prisma.organization.upsert({
    where: { id: ctx.orgId },
    create: { id: ctx.orgId },
    update: {},
  });

  const project = await prisma.project.create({
    data: {
      organizationId: ctx.orgId,
      businessName: req.businessName ?? "—",
      clientName: req.clientName ?? "—",
      requirements: req.brief,
      budgetAmount: "pricing" in content ? content.pricing.total : 0,
      budgetCurrency: req.currency ?? "USD",
      status: "generated",
      documents: {
        create: [
          {
            organizationId: ctx.orgId,
            docType: req.templateKey,
            templateKey: req.templateKey,
            title: content.title,
            content: toJson(content),
            versions: {
              create: {
                content: toJson(content),
                cause: "generate",
                createdById: ctx.userId,
              },
            },
          },
        ],
      },
    },
    select: { id: true, documents: { select: { id: true } } },
  });

  await recordUsage(ctx.orgId, ctx.userId, "generation", 1, {
    projectId: project.id,
    templateKey: req.templateKey,
  });
  void recordAudit({
    orgId: ctx.orgId,
    actorId: ctx.userId,
    action: "project.create",
    entityType: "project",
    entityId: project.id,
    metadata: { templateKey: req.templateKey },
  });

  return { projectId: project.id, documentId: project.documents[0].id };
}
