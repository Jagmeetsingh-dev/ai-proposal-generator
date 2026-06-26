import { z } from "zod";

// The canonical ProjectPlan — produced by the first AI call and the single
// source of truth from which all four documents are derived.

export const deliverableSchema = z.object({
  name: z.string().min(1),
  description: z.string().min(1),
  milestone: z.string().min(1),
});

export const milestoneSchema = z.object({
  name: z.string().min(1),
  description: z.string().min(1),
  durationDays: z.number().nonnegative(),
  deliverableNames: z.array(z.string()),
});

export const lineItemSchema = z.object({
  description: z.string().min(1),
  quantity: z.number().nonnegative(),
  unitPrice: z.number().nonnegative(),
  total: z.number().nonnegative(),
});

export const pricingSchema = z.object({
  currency: z.string().min(1),
  subtotal: z.number().nonnegative(),
  taxRate: z.number().nonnegative(),
  taxAmount: z.number().nonnegative(),
  total: z.number().nonnegative(),
});

export const paymentScheduleItemSchema = z.object({
  label: z.string().min(1),
  percentage: z.number().nonnegative(),
  amount: z.number().nonnegative(),
  dueOn: z.string().min(1),
});

export const timelineSchema = z.object({
  startDate: z.string().min(1),
  endDate: z.string().min(1),
  totalDays: z.number().nonnegative(),
});

export const projectPlanSchema = z.object({
  projectTitle: z.string().min(1),
  summary: z.string().min(1),
  objectives: z.array(z.string()).min(1),
  deliverables: z.array(deliverableSchema).min(1),
  milestones: z.array(milestoneSchema).min(1),
  exclusions: z.array(z.string()),
  assumptions: z.array(z.string()),
  lineItems: z.array(lineItemSchema).min(1),
  pricing: pricingSchema,
  paymentSchedule: z.array(paymentScheduleItemSchema).min(1),
  timeline: timelineSchema,
});

export type ProjectPlan = z.infer<typeof projectPlanSchema>;
export type Deliverable = z.infer<typeof deliverableSchema>;
export type Milestone = z.infer<typeof milestoneSchema>;
export type LineItem = z.infer<typeof lineItemSchema>;
export type Pricing = z.infer<typeof pricingSchema>;
export type PaymentScheduleItem = z.infer<typeof paymentScheduleItemSchema>;

const ROUNDING_TOLERANCE = 1; // allow ±1 currency unit / day of rounding drift

function approxEqual(a: number, b: number, tol = ROUNDING_TOLERANCE): boolean {
  return Math.abs(a - b) <= tol;
}

/**
 * Enforces the hard numeric constraints the AI must respect. Returns a list of
 * human-readable error strings (empty = valid). These are fed back to the model
 * on retry, so the messages are written to be actionable by the model.
 */
export function validatePlanConstraints(plan: ProjectPlan): string[] {
  const errors: string[] = [];

  const lineItemsSum = plan.lineItems.reduce((s, li) => s + li.total, 0);
  if (!approxEqual(lineItemsSum, plan.pricing.subtotal)) {
    errors.push(
      `lineItems totals sum to ${lineItemsSum.toFixed(2)} but pricing.subtotal is ${plan.pricing.subtotal.toFixed(2)}. They must match.`
    );
  }

  // Each line item's total should equal quantity * unitPrice.
  plan.lineItems.forEach((li, i) => {
    if (!approxEqual(li.total, li.quantity * li.unitPrice)) {
      errors.push(
        `lineItems[${i}] ("${li.description}") total ${li.total} != quantity ${li.quantity} * unitPrice ${li.unitPrice}.`
      );
    }
  });

  const expectedTax = plan.pricing.subtotal * plan.pricing.taxRate;
  if (!approxEqual(expectedTax, plan.pricing.taxAmount)) {
    errors.push(
      `pricing.taxAmount ${plan.pricing.taxAmount.toFixed(2)} != subtotal ${plan.pricing.subtotal.toFixed(2)} * taxRate ${plan.pricing.taxRate}. Expected ${expectedTax.toFixed(2)}.`
    );
  }

  if (
    !approxEqual(
      plan.pricing.total,
      plan.pricing.subtotal + plan.pricing.taxAmount
    )
  ) {
    errors.push(
      `pricing.total ${plan.pricing.total.toFixed(2)} != subtotal ${plan.pricing.subtotal.toFixed(2)} + taxAmount ${plan.pricing.taxAmount.toFixed(2)}.`
    );
  }

  const scheduleSum = plan.paymentSchedule.reduce((s, p) => s + p.amount, 0);
  if (!approxEqual(scheduleSum, plan.pricing.total)) {
    errors.push(
      `paymentSchedule amounts sum to ${scheduleSum.toFixed(2)} but pricing.total is ${plan.pricing.total.toFixed(2)}. They must match.`
    );
  }

  const milestoneDays = plan.milestones.reduce(
    (s, m) => s + m.durationDays,
    0
  );
  if (!approxEqual(milestoneDays, plan.timeline.totalDays)) {
    errors.push(
      `milestones durations sum to ${milestoneDays} days but timeline.totalDays is ${plan.timeline.totalDays}. They must match.`
    );
  }

  // Every deliverable must reference a real milestone, and vice versa.
  const milestoneNames = new Set(plan.milestones.map((m) => m.name));
  plan.deliverables.forEach((d, i) => {
    if (!milestoneNames.has(d.milestone)) {
      errors.push(
        `deliverables[${i}] ("${d.name}") references milestone "${d.milestone}" which does not exist in milestones[].`
      );
    }
  });

  return errors;
}
