import { z } from "zod";

import { CURRENCY_CODES } from "@/lib/constants";

// The input brief. Timeline can be expressed either as a start date +
// duration, or as a start date + target end date. The base object is shared
// between the form schema (below) and the chat tool schema so the two intake
// paths can never drift.
const briefObject = z.object({
  businessName: z.string().trim().min(1, "Your business name is required"),
  clientName: z.string().trim().min(1, "Client name is required"),
  requirements: z
    .string()
    .trim()
    .min(20, "Describe the requirements in a bit more detail (20+ chars)"),

  budgetCurrency: z.enum(CURRENCY_CODES),
  budgetIsRange: z.boolean().default(false),
  budgetAmount: z.coerce
    .number({ invalid_type_error: "Enter a budget amount" })
    .positive("Budget must be greater than 0"),
  budgetMax: z.coerce.number().positive().optional(),

  timelineMode: z.enum(["duration", "endDate"]).default("duration"),
  startDate: z.string().min(1, "Start date is required"),
  durationDays: z.coerce.number().int().positive().optional(),
  endDate: z.string().optional(),

  logo: z.string().optional(), // base64 data URL

  // Honored only when budgetIsRange; min/max validated together below.
});

// What the chat model fills when it has collected a complete brief. The logo
// never comes from the model, and field descriptions guide slot-filling.
export const briefToolSchema = briefObject.omit({ logo: true }).extend({
  requirements: briefObject.shape.requirements.describe(
    "The project requirements in the user's words, as detailed as they gave them"
  ),
  startDate: z
    .string()
    .min(1)
    .describe("Project start date in YYYY-MM-DD format"),
  budgetIsRange: z
    .boolean()
    .default(false)
    .describe("true when the user gave a min-max budget range"),
});

export const briefSchema = briefObject.superRefine((data, ctx) => {
    if (data.budgetIsRange) {
      if (data.budgetMax == null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["budgetMax"],
          message: "Enter the top of the range",
        });
      } else if (data.budgetMax <= data.budgetAmount) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["budgetMax"],
          message: "Max must be greater than min",
        });
      }
    }

    if (data.timelineMode === "duration") {
      if (!data.durationDays) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["durationDays"],
          message: "Enter a duration",
        });
      }
    } else {
      if (!data.endDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["endDate"],
          message: "Enter a target end date",
        });
      } else if (new Date(data.endDate) <= new Date(data.startDate)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["endDate"],
          message: "End date must be after the start date",
        });
      }
    }
  });

export type BriefInput = z.infer<typeof briefSchema>;

// Normalizes either timeline mode into a concrete startDate + durationDays.
export function resolveTimeline(data: BriefInput): {
  startDate: Date;
  durationDays: number;
} {
  const startDate = new Date(data.startDate);
  if (data.timelineMode === "endDate" && data.endDate) {
    const end = new Date(data.endDate);
    const ms = end.getTime() - startDate.getTime();
    const days = Math.max(1, Math.round(ms / (1000 * 60 * 60 * 24)));
    return { startDate, durationDays: days };
  }
  return { startDate, durationDays: data.durationDays ?? 30 };
}
