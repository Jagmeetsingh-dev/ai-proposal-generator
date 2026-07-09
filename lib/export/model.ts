// Normalized export model: every document type (pipeline + single templates)
// flattens into one block list, and each output format renders those blocks.
// All numbers come from the stored structured data — serializers never do math.
import { formatMoney } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import type {
  ContractDoc,
  InvoiceDoc,
  ProposalDoc,
  QuotationDoc,
  Section,
  SimpleDoc,
  SowDoc,
} from "@/lib/validation/documents";
import type { Pricing } from "@/lib/validation/plan";

export type ExportBlock =
  | { kind: "title"; text: string }
  | { kind: "heading"; text: string }
  | { kind: "paragraph"; markdown: string }
  | { kind: "list"; items: string[] }
  | {
      kind: "table";
      columns: string[];
      rows: string[][];
    };

function sectionBlocks(sections: Section[]): ExportBlock[] {
  const blocks: ExportBlock[] = [];
  for (const section of sections) {
    if (section.heading) blocks.push({ kind: "heading", text: section.heading });
    for (const chunk of section.body.split(/\n{2,}/)) {
      const lines = chunk.split(/\n/).map((l) => l.trim());
      const listItems = lines.filter((l) => /^[-*]\s+/.test(l));
      if (listItems.length > 0 && listItems.length === lines.filter(Boolean).length) {
        blocks.push({
          kind: "list",
          items: listItems.map((l) => l.replace(/^[-*]\s+/, "")),
        });
      } else if (chunk.trim()) {
        blocks.push({ kind: "paragraph", markdown: chunk.trim() });
      }
    }
  }
  return blocks;
}

function pricingRows(pricing: Pricing): string[][] {
  const rows = [
    ["Subtotal", formatMoney(pricing.subtotal, pricing.currency)],
  ];
  if (pricing.taxAmount > 0) {
    rows.push([
      `Tax (${(pricing.taxRate * 100).toFixed(0)}%)`,
      formatMoney(pricing.taxAmount, pricing.currency),
    ]);
  }
  rows.push(["Total", formatMoney(pricing.total, pricing.currency)]);
  return rows;
}

export function buildExportModel(
  docType: string,
  content: unknown
): ExportBlock[] {
  switch (docType) {
    case "proposal": {
      const doc = content as ProposalDoc;
      return [
        { kind: "title", text: doc.title },
        ...sectionBlocks(doc.sections),
        { kind: "heading", text: "Deliverables" },
        {
          kind: "table",
          columns: ["Deliverable", "Description", "Milestone"],
          rows: doc.deliverables.map((d) => [d.name, d.description, d.milestone]),
        },
        { kind: "heading", text: "Investment" },
        { kind: "table", columns: ["", ""], rows: pricingRows(doc.pricing) },
        { kind: "heading", text: "Payment Schedule" },
        {
          kind: "table",
          columns: ["Installment", "Due", "%", "Amount"],
          rows: doc.paymentSchedule.map((p) => [
            p.label,
            p.dueOn,
            `${p.percentage}%`,
            formatMoney(p.amount, doc.pricing.currency),
          ]),
        },
        {
          kind: "paragraph",
          markdown: `Timeline: ${formatDate(doc.timeline.startDate)} – ${formatDate(doc.timeline.endDate)} (${doc.timeline.totalDays} days)`,
        },
      ];
    }
    case "sow": {
      const doc = content as SowDoc;
      return [
        { kind: "title", text: doc.title },
        ...sectionBlocks(doc.sections),
        { kind: "heading", text: "Deliverables" },
        {
          kind: "table",
          columns: ["Deliverable", "Description", "Milestone"],
          rows: doc.deliverables.map((d) => [d.name, d.description, d.milestone]),
        },
        { kind: "heading", text: "Milestones" },
        {
          kind: "table",
          columns: ["Milestone", "Description", "Duration (days)"],
          rows: doc.milestones.map((m) => [
            m.name,
            m.description,
            String(m.durationDays),
          ]),
        },
        { kind: "heading", text: "Exclusions" },
        { kind: "list", items: doc.exclusions },
        { kind: "heading", text: "Assumptions" },
        { kind: "list", items: doc.assumptions },
      ];
    }
    case "contract": {
      const doc = content as ContractDoc;
      return [
        { kind: "title", text: doc.title },
        {
          kind: "paragraph",
          markdown: `Between **${doc.parties.provider}** (Provider) and **${doc.parties.client}** (Client), effective ${formatDate(doc.effectiveDate)}.`,
        },
        ...sectionBlocks(doc.sections),
        { kind: "heading", text: "Fees" },
        { kind: "table", columns: ["", ""], rows: pricingRows(doc.pricing) },
        { kind: "heading", text: "Payment Schedule" },
        {
          kind: "table",
          columns: ["Installment", "Due", "%", "Amount"],
          rows: doc.paymentSchedule.map((p) => [
            p.label,
            p.dueOn,
            `${p.percentage}%`,
            formatMoney(p.amount, doc.pricing.currency),
          ]),
        },
      ];
    }
    case "invoice": {
      const doc = content as InvoiceDoc;
      return [
        { kind: "title", text: doc.title },
        {
          kind: "table",
          columns: ["", ""],
          rows: [
            ["Invoice #", doc.invoiceNumber],
            ["From", doc.billedFrom],
            ["To", doc.billedTo],
            ["Issued", formatDate(doc.issueDate)],
            ["Due", formatDate(doc.dueDate)],
          ],
        },
        { kind: "heading", text: "Line Items" },
        {
          kind: "table",
          columns: ["Description", "Qty", "Unit", "Total"],
          rows: doc.lineItems.map((li) => [
            li.description,
            String(li.quantity),
            formatMoney(li.unitPrice, doc.pricing.currency),
            formatMoney(li.total, doc.pricing.currency),
          ]),
        },
        { kind: "table", columns: ["", ""], rows: pricingRows(doc.pricing) },
        { kind: "heading", text: "Payment Instructions" },
        { kind: "paragraph", markdown: doc.paymentInstructions },
        ...(doc.notes
          ? ([
              { kind: "heading", text: "Notes" },
              { kind: "paragraph", markdown: doc.notes },
            ] as ExportBlock[])
          : []),
      ];
    }
    default: {
      // Single-template documents: sections, plus a pricing table if present.
      const doc = content as SimpleDoc | QuotationDoc;
      const blocks: ExportBlock[] = [
        { kind: "title", text: doc.title },
        ...sectionBlocks(doc.sections),
      ];
      if ("lineItems" in doc && "pricing" in doc) {
        blocks.push(
          { kind: "heading", text: "Itemized Pricing" },
          {
            kind: "table",
            columns: ["Description", "Qty", "Unit", "Total"],
            rows: doc.lineItems.map((li) => [
              li.description,
              String(li.quantity),
              formatMoney(li.unitPrice, doc.pricing.currency),
              formatMoney(li.total, doc.pricing.currency),
            ]),
          },
          { kind: "table", columns: ["", ""], rows: pricingRows(doc.pricing) }
        );
      }
      return blocks;
    }
  }
}
