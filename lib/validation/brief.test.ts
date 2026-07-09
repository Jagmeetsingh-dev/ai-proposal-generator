import { describe, expect, it } from "vitest";

import { briefSchema, briefToolSchema } from "@/lib/validation/brief";

const COMPLETE_BRIEF = {
  businessName: "Acme Studio",
  clientName: "Globex Corp",
  requirements:
    "A five-page marketing website with CMS, contact forms, and analytics.",
  budgetCurrency: "USD" as const,
  budgetIsRange: false,
  budgetAmount: 8000,
  timelineMode: "duration" as const,
  startDate: "2026-08-01",
  durationDays: 45,
};

describe("chat brief tool → form schema round trip", () => {
  it("a complete tool payload passes the full form schema", () => {
    const toolParsed = briefToolSchema.parse(COMPLETE_BRIEF);
    const formParsed = briefSchema.safeParse(toolParsed);
    expect(formParsed.success).toBe(true);
  });

  it("the tool schema never carries a logo", () => {
    const parsed = briefToolSchema.parse({
      ...COMPLETE_BRIEF,
      logo: "data:image/png;base64,xxxx",
    });
    expect("logo" in parsed).toBe(false);
  });

  it("cross-field rules still catch a range budget without a max", () => {
    const result = briefSchema.safeParse({
      ...COMPLETE_BRIEF,
      budgetIsRange: true,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((i) => i.path[0] === "budgetMax")).toBe(
        true
      );
    }
  });

  it("cross-field rules still catch end-date mode without an end date", () => {
    const result = briefSchema.safeParse({
      ...COMPLETE_BRIEF,
      timelineMode: "endDate",
      durationDays: undefined,
    });
    expect(result.success).toBe(false);
  });
});
