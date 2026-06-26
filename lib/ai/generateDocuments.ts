import { completeJson } from "./client";
import type { PipelineInput } from "./types";
import type { ProjectPlan } from "@/lib/validation/plan";
import {
  aiSectionsSchema,
  aiInvoiceSchema,
  recomputeInvoicePricing,
  type Section,
  type ProposalDoc,
  type SowDoc,
  type ContractDoc,
  type InvoiceDoc,
} from "@/lib/validation/documents";

// Compact plan context shared with every document prompt so prose references
// the correct, already-decided facts (and never invents new numbers).
function planContext(plan: ProjectPlan): string {
  return `PROJECT PLAN (already decided — do NOT change any numbers, names, or dates):
Title: ${plan.projectTitle}
Summary: ${plan.summary}
Objectives: ${plan.objectives.join("; ")}
Deliverables: ${plan.deliverables.map((d) => `${d.name} (${d.milestone})`).join("; ")}
Milestones: ${plan.milestones.map((m) => `${m.name} — ${m.durationDays}d`).join("; ")}
Exclusions: ${plan.exclusions.join("; ")}
Assumptions: ${plan.assumptions.join("; ")}
Pricing: subtotal ${plan.pricing.subtotal}, tax ${plan.pricing.taxAmount}, total ${plan.pricing.total} ${plan.pricing.currency}
Payment schedule: ${plan.paymentSchedule.map((p) => `${p.label} ${p.percentage}% = ${p.amount} (${p.dueOn})`).join("; ")}
Timeline: ${plan.timeline.startDate} to ${plan.timeline.endDate} (${plan.timeline.totalDays} days)`;
}

// Re-id sections deterministically so React keys + PATCH targeting are stable.
function reId(sections: Section[], prefix: string): Section[] {
  return sections.map((s, i) => ({
    id: `${prefix}-${i + 1}`,
    heading: s.heading,
    body: s.body,
  }));
}

async function generateSections(
  system: string,
  user: string,
  prefix: string
): Promise<Section[]> {
  const raw = await completeJson({ system, user, maxTokens: 5000 });
  const parsed = aiSectionsSchema.parse(raw);
  return reId(parsed.sections, prefix);
}

// --- Proposal ----------------------------------------------------------------

const PROPOSAL_SYSTEM = `You write polished, persuasive client proposals for a freelancer/agency.
Tables for deliverables, pricing, payment schedule, and timeline are rendered separately by the app — do NOT reproduce them. Write only the narrative.
Respond with ONLY valid JSON: { "sections": [ { "id": string, "heading": string, "body": string } ] }. No markdown, no backticks.
Each body is 1-3 short paragraphs of plain prose (no markdown formatting inside).
Include these sections in order: Introduction; Understanding Your Needs; Our Proposed Approach; Deliverables Overview; Timeline Overview; Investment Summary; Why ${"{{BUSINESS}}"}; Next Steps.`;

export async function generateProposal(
  plan: ProjectPlan,
  input: PipelineInput
): Promise<ProposalDoc> {
  const system = PROPOSAL_SYSTEM.replace("{{BUSINESS}}", input.businessName);
  const user = `${planContext(plan)}

Provider (you): ${input.businessName}
Client: ${input.clientName}

Write the proposal narrative now.`;
  const sections = await generateSections(system, user, "proposal");
  return {
    title: `Proposal — ${plan.projectTitle}`,
    sections,
    deliverables: plan.deliverables,
    pricing: plan.pricing,
    paymentSchedule: plan.paymentSchedule,
    timeline: plan.timeline,
  };
}

// --- Scope of Work -----------------------------------------------------------

const SOW_SYSTEM = `You write detailed, precise Scope of Work documents.
The deliverables table, milestone schedule, exclusions list, and assumptions list are rendered separately by the app — do NOT reproduce those lists. Write only the narrative sections.
Respond with ONLY valid JSON: { "sections": [ { "id": string, "heading": string, "body": string } ] }. No markdown, no backticks.
Include these sections in order: Project Overview; Methodology & Approach; Deliverables Detail (describe quality/format expectations, not a list); Acceptance Criteria; Change Management; Client Responsibilities.`;

export async function generateSOW(
  plan: ProjectPlan,
  input: PipelineInput
): Promise<SowDoc> {
  const user = `${planContext(plan)}

Provider: ${input.businessName}
Client: ${input.clientName}

Write the Scope of Work narrative now.`;
  const sections = await generateSections(SOW_SYSTEM, user, "sow");
  return {
    title: `Scope of Work — ${plan.projectTitle}`,
    sections,
    deliverables: plan.deliverables,
    milestones: plan.milestones,
    exclusions: plan.exclusions,
    assumptions: plan.assumptions,
  };
}

// --- Contract ----------------------------------------------------------------

const CONTRACT_SYSTEM = `You draft a clear, plain-English services agreement template between a provider and a client.
The pricing summary and payment schedule table are rendered separately — do NOT reproduce them; instead reference them ("as set out in the Payment Schedule").
Respond with ONLY valid JSON: { "sections": [ { "id": string, "heading": string, "body": string } ] }. No markdown, no backticks.
Use bracketed placeholders like [Governing jurisdiction] where specifics are unknown.
Include these sections in order: Recitals; Scope of Services; Term; Payment Terms; Intellectual Property; Revisions; Confidentiality; Warranties & Disclaimers; Limitation of Liability; Termination; Governing Law; Entire Agreement.
This is a template, not legal advice.`;

export async function generateContract(
  plan: ProjectPlan,
  input: PipelineInput
): Promise<ContractDoc> {
  const user = `${planContext(plan)}

Provider (Service Provider): ${input.businessName}
Client: ${input.clientName}
Effective date: ${plan.timeline.startDate}

Write the agreement clauses now.`;
  const sections = await generateSections(CONTRACT_SYSTEM, user, "contract");
  return {
    title: `Services Agreement — ${plan.projectTitle}`,
    parties: { provider: input.businessName, client: input.clientName },
    effectiveDate: plan.timeline.startDate,
    sections,
    pricing: plan.pricing,
    paymentSchedule: plan.paymentSchedule,
  };
}

// --- Invoice -----------------------------------------------------------------

const INVOICE_SYSTEM = `You write the payment instructions and a short note for a professional invoice.
Respond with ONLY valid JSON: { "paymentInstructions": string, "notes": string }. No markdown, no backticks.
paymentInstructions: 1-3 short lines, generic and safe (bank transfer / online payment placeholders, reference the invoice number). Use bracketed placeholders for real account details, e.g. [Bank name], [Account number].
notes: one short courteous line (e.g. thanks, or referencing the deposit/payment schedule).`;

function makeInvoiceNumber(date: Date): string {
  const ymd = date.toISOString().slice(0, 10).replace(/-/g, "");
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `INV-${ymd}-${rand}`;
}

export async function generateInvoice(
  plan: ProjectPlan,
  input: PipelineInput
): Promise<InvoiceDoc> {
  const raw = await completeJson({
    system: INVOICE_SYSTEM,
    user: `${planContext(plan)}

Provider: ${input.businessName}
Client: ${input.clientName}
First installment: ${plan.paymentSchedule[0]?.label} = ${plan.paymentSchedule[0]?.amount} ${plan.pricing.currency}

Write the invoice payment instructions and note now.`,
    maxTokens: 1200,
  });
  const ai = aiInvoiceSchema.parse(raw);

  const issue = new Date();
  const due = new Date(issue);
  due.setDate(due.getDate() + 14);

  // Pricing is recomputed from the canonical line items so it stays consistent.
  const pricing = recomputeInvoicePricing(
    plan.lineItems,
    plan.pricing.taxRate,
    plan.pricing.currency
  );

  return {
    title: `Invoice — ${plan.projectTitle}`,
    invoiceNumber: makeInvoiceNumber(issue),
    billedFrom: input.businessName,
    billedTo: input.clientName,
    issueDate: issue.toISOString().slice(0, 10),
    dueDate: due.toISOString().slice(0, 10),
    lineItems: plan.lineItems,
    pricing,
    paymentInstructions: ai.paymentInstructions,
    notes: ai.notes,
  };
}
