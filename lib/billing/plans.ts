// Plan configuration — pure data, client-safe. Stripe price ids attach to
// these keys via env (lib/billing/stripe.ts); limits are enforced by
// lib/billing/quota.ts.

export type PlanKey = "free" | "pro" | "team";

export interface PlanLimits {
  /* null = unlimited */
  generationsPerMonth: number | null;
  aiActionsPerMonth: number | null;
  chatMessagesPerDay: number | null;
  exportsPerMonth: number | null;
  seats: number | null;
}

export interface PlanDef {
  key: PlanKey;
  name: string;
  blurb: string;
  priceMonthly: number | null; // display price; must match the Stripe price
  limits: PlanLimits;
}

export const PLANS: Record<PlanKey, PlanDef> = {
  free: {
    key: "free",
    name: "Free",
    blurb: "Try the workspace on real client work.",
    priceMonthly: 0,
    limits: {
      generationsPerMonth: 10,
      aiActionsPerMonth: 50,
      chatMessagesPerDay: 100,
      exportsPerMonth: 40,
      seats: 3,
    },
  },
  pro: {
    key: "pro",
    name: "Pro",
    blurb: "For freelancers sending documents every week.",
    priceMonthly: 19,
    limits: {
      generationsPerMonth: 100,
      aiActionsPerMonth: 1000,
      chatMessagesPerDay: 1000,
      exportsPerMonth: null,
      seats: 10,
    },
  },
  team: {
    key: "team",
    name: "Team",
    blurb: "For agencies running client work together.",
    priceMonthly: 49,
    limits: {
      generationsPerMonth: null,
      aiActionsPerMonth: null,
      chatMessagesPerDay: null,
      exportsPerMonth: null,
      seats: null,
    },
  },
};

export function planFor(key: string | null | undefined): PlanDef {
  return PLANS[(key as PlanKey) ?? "free"] ?? PLANS.free;
}
