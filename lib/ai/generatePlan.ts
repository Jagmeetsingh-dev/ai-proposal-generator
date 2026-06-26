import { completeJson } from "./client";
import type { PipelineInput } from "./types";
import {
  projectPlanSchema,
  validatePlanConstraints,
  type ProjectPlan,
} from "@/lib/validation/plan";

const PLAN_SYSTEM = `You are an expert proposal and scope-of-work planner for freelancers and agencies.
You convert a short client brief, a budget, and a timeline into ONE canonical, internally-consistent project plan.
This plan is the single source of truth from which a proposal, scope of work, contract, and invoice will all be derived, so every number must be exact and self-consistent.

Respond with ONLY valid JSON matching this exact TypeScript shape. No markdown, no backticks, no explanation.

{
  "projectTitle": string,
  "summary": string,                      // 2-3 sentence plain-language summary
  "objectives": string[],                 // 3-6 concrete objectives
  "deliverables": [                        // the shared spine; 3-8 items
    { "name": string, "description": string, "milestone": string }
  ],
  "milestones": [                          // 2-5 phases
    { "name": string, "description": string, "durationDays": number, "deliverableNames": string[] }
  ],
  "exclusions": string[],                  // 3-6 things explicitly NOT included
  "assumptions": string[],                 // 3-6 assumptions
  "lineItems": [                           // priced work items
    { "description": string, "quantity": number, "unitPrice": number, "total": number }
  ],
  "pricing": {
    "currency": string,
    "subtotal": number,
    "taxRate": number,                     // decimal, e.g. 0.0 for none, 0.2 for 20%
    "taxAmount": number,
    "total": number
  },
  "paymentSchedule": [                      // 2-4 installments
    { "label": string, "percentage": number, "amount": number, "dueOn": string }
  ],
  "timeline": { "startDate": string, "endDate": string, "totalDays": number }
}

HARD CONSTRAINTS — these must hold exactly:
- Every lineItem: total === quantity * unitPrice.
- Sum of lineItems.total === pricing.subtotal.
- pricing.taxAmount === pricing.subtotal * pricing.taxRate.
- pricing.total === pricing.subtotal + pricing.taxAmount.
- Sum of paymentSchedule.amount === pricing.total (to the cent).
- Sum of paymentSchedule.percentage === 100.
- Sum of milestones.durationDays === timeline.totalDays.
- Every deliverable.milestone must be an exact name of one of the milestones.
- Each milestone.deliverableNames must reference real deliverable names.
- Round all money to 2 decimals; choose unitPrice/quantity so totals are exact.

PRICING GUIDANCE:
- Fit the total to the client's stated budget. If a single amount is given, the total should land at or just under it. If a range is given, target the middle of the range.
- Default taxRate to 0 unless the brief implies otherwise.`;

function buildPlanUserPrompt(input: PipelineInput): string {
  const budget = input.budgetIsRange
    ? `${input.budgetCurrency} ${input.budgetAmount} to ${input.budgetMax} (a range)`
    : `${input.budgetCurrency} ${input.budgetAmount}`;

  return `BRIEF:
${input.requirements}

BUSINESS (the provider): ${input.businessName}
CLIENT: ${input.clientName}
BUDGET: ${budget}
CURRENCY: ${input.budgetCurrency}
START DATE: ${input.startDate}
TOTAL DURATION: ${input.durationDays} days (timeline.totalDays must equal this, and the milestone durations must sum to it)
END DATE: compute as start date + ${input.durationDays} days and put it in timeline.endDate (YYYY-MM-DD).

Produce the canonical project plan now as a single JSON object.`;
}

export async function generatePlan(
  input: PipelineInput
): Promise<ProjectPlan> {
  let userPrompt = buildPlanUserPrompt(input);
  let lastErrors: string[] = [];

  for (let attempt = 0; attempt < 2; attempt++) {
    const raw = await completeJson({
      system: PLAN_SYSTEM,
      user: userPrompt,
      maxTokens: 8000,
      temperature: 0.4,
    });

    const parsed = projectPlanSchema.safeParse(raw);
    if (!parsed.success) {
      lastErrors = parsed.error.issues.map(
        (i) => `${i.path.join(".")}: ${i.message}`
      );
    } else {
      const constraintErrors = validatePlanConstraints(parsed.data);
      if (constraintErrors.length === 0) {
        return parsed.data;
      }
      lastErrors = constraintErrors;
    }

    // Retry once, feeding the specific failures back to the model.
    userPrompt = `${buildPlanUserPrompt(input)}

Your previous attempt failed validation with these errors. Fix ALL of them and return corrected JSON:
- ${lastErrors.join("\n- ")}`;
  }

  throw new Error(
    `Could not produce a valid project plan. Validation issues: ${lastErrors.join("; ")}`
  );
}
