import { z } from "zod";

import {
  deliverableSchema,
  milestoneSchema,
  lineItemSchema,
  pricingSchema,
  paymentScheduleItemSchema,
  timelineSchema,
} from "./plan";

// A narrative section of a document — the editable prose unit.
export const sectionSchema = z.object({
  id: z.string().min(1),
  heading: z.string(),
  body: z.string(),
});
export type Section = z.infer<typeof sectionSchema>;

// --- What each AI call returns (narrative only) -----------------------------
// Tabular/numeric data is injected from the plan in code, never re-generated,
// so the four documents cannot drift from each other.

export const aiSectionsSchema = z.object({
  sections: z.array(sectionSchema).min(1),
});
export type AiSections = z.infer<typeof aiSectionsSchema>;

export const aiInvoiceSchema = z.object({
  paymentInstructions: z.string(),
  notes: z.string().default(""),
});
export type AiInvoice = z.infer<typeof aiInvoiceSchema>;

// --- Assembled documents stored on the Project (editable) -------------------

export const proposalDocSchema = z.object({
  title: z.string(),
  sections: z.array(sectionSchema),
  deliverables: z.array(deliverableSchema),
  pricing: pricingSchema,
  paymentSchedule: z.array(paymentScheduleItemSchema),
  timeline: timelineSchema,
});
export type ProposalDoc = z.infer<typeof proposalDocSchema>;

export const sowDocSchema = z.object({
  title: z.string(),
  sections: z.array(sectionSchema),
  deliverables: z.array(deliverableSchema),
  milestones: z.array(milestoneSchema),
  exclusions: z.array(z.string()),
  assumptions: z.array(z.string()),
});
export type SowDoc = z.infer<typeof sowDocSchema>;

export const contractDocSchema = z.object({
  title: z.string(),
  parties: z.object({
    provider: z.string(),
    client: z.string(),
  }),
  effectiveDate: z.string(),
  sections: z.array(sectionSchema),
  pricing: pricingSchema,
  paymentSchedule: z.array(paymentScheduleItemSchema),
});
export type ContractDoc = z.infer<typeof contractDocSchema>;

export const invoiceDocSchema = z.object({
  title: z.string(),
  invoiceNumber: z.string(),
  billedFrom: z.string(),
  billedTo: z.string(),
  issueDate: z.string(),
  dueDate: z.string(),
  lineItems: z.array(lineItemSchema),
  // taxRate is editable; subtotal/taxAmount/total are recomputed on the client.
  pricing: pricingSchema,
  paymentInstructions: z.string(),
  notes: z.string(),
});
export type InvoiceDoc = z.infer<typeof invoiceDocSchema>;

// --- Single-document templates (NDA, quotation, letters, …) ------------------
// A degenerate canonical plan: narrative sections only, plus — for priced
// documents — line items whose totals are always computed in code.

export const simpleDocSchema = z.object({
  title: z.string(),
  sections: z.array(sectionSchema).min(1),
});
export type SimpleDoc = z.infer<typeof simpleDocSchema>;

export const quotationDocSchema = simpleDocSchema.extend({
  lineItems: z.array(lineItemSchema).min(1),
  pricing: pricingSchema,
});
export type QuotationDoc = z.infer<typeof quotationDocSchema>;

// Recompute invoice pricing from line items + tax rate. Used on the client when
// the user edits amounts, and on the server when assembling/saving.
export function recomputeInvoicePricing(
  lineItems: z.infer<typeof lineItemSchema>[],
  taxRate: number,
  currency: string
): z.infer<typeof pricingSchema> {
  const subtotal = lineItems.reduce(
    (s, li) => s + (Number.isFinite(li.total) ? li.total : 0),
    0
  );
  const taxAmount = round2(subtotal * taxRate);
  return {
    currency,
    subtotal: round2(subtotal),
    taxRate,
    taxAmount,
    total: round2(subtotal + taxAmount),
  };
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
