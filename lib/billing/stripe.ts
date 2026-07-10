// Stripe wiring — server-only. Everything is env-gated: without keys the app
// runs exactly as before (plans display-only, upgrade buttons disabled), the
// same pattern as the Resend email fallback.
import "server-only";
import Stripe from "stripe";

import { env } from "@/lib/env";
import { prisma } from "@/lib/db";
import type { PlanKey } from "@/lib/billing/plans";

// Checkout needs the secret key + both price ids; the webhook additionally
// needs STRIPE_WEBHOOK_SECRET (checked in its route).
export const stripeEnabled = Boolean(
  env.STRIPE_SECRET_KEY &&
    env.STRIPE_PRICE_PRO_MONTHLY &&
    env.STRIPE_PRICE_TEAM_MONTHLY
);

let client: Stripe | null = null;

export function getStripe(): Stripe {
  if (!env.STRIPE_SECRET_KEY) {
    throw new Error("Stripe is not configured (STRIPE_SECRET_KEY missing).");
  }
  client ??= new Stripe(env.STRIPE_SECRET_KEY);
  return client;
}

const PRICE_BY_PLAN: Partial<Record<PlanKey, string | undefined>> = {
  pro: env.STRIPE_PRICE_PRO_MONTHLY,
  team: env.STRIPE_PRICE_TEAM_MONTHLY,
};

export function priceForPlan(planKey: PlanKey): string | null {
  return PRICE_BY_PLAN[planKey] ?? null;
}

export function planForPrice(priceId: string | null | undefined): PlanKey | null {
  if (!priceId) return null;
  if (priceId === env.STRIPE_PRICE_PRO_MONTHLY) return "pro";
  if (priceId === env.STRIPE_PRICE_TEAM_MONTHLY) return "team";
  return null;
}

// Reuse the org's Stripe customer or create one, persisting the id on the
// (possibly new) Subscription row so webhooks can find the org later.
export async function ensureStripeCustomer(
  orgId: string,
  email: string | null
): Promise<string> {
  const existing = await prisma.subscription.findUnique({
    where: { organizationId: orgId },
    select: { stripeCustomerId: true },
  });
  if (existing?.stripeCustomerId) return existing.stripeCustomerId;

  const customer = await getStripe().customers.create({
    email: email ?? undefined,
    metadata: { organizationId: orgId },
  });
  await prisma.subscription.upsert({
    where: { organizationId: orgId },
    create: { organizationId: orgId, stripeCustomerId: customer.id },
    update: { stripeCustomerId: customer.id },
  });
  return customer.id;
}

// Mirror a Stripe subscription onto the org's Subscription row. Used by the
// webhook for created/updated/deleted events; unknown prices are ignored so a
// stray product in the Stripe account can't corrupt plan state.
export async function syncStripeSubscription(
  orgId: string,
  sub: Stripe.Subscription
): Promise<void> {
  const item = sub.items.data[0];
  const planKey = planForPrice(item?.price?.id);
  const ended = sub.status === "canceled" || sub.status === "incomplete_expired";

  await prisma.subscription.upsert({
    where: { organizationId: orgId },
    create: {
      organizationId: orgId,
      planKey: ended ? "free" : (planKey ?? "free"),
      status: sub.status,
      stripeCustomerId:
        typeof sub.customer === "string" ? sub.customer : sub.customer.id,
      stripeSubscriptionId: ended ? null : sub.id,
      currentPeriodStart: new Date(sub.current_period_start * 1000),
      currentPeriodEnd: new Date(sub.current_period_end * 1000),
      seats: item?.quantity ?? null,
    },
    update: {
      planKey: ended ? "free" : (planKey ?? undefined),
      status: sub.status,
      stripeSubscriptionId: ended ? null : sub.id,
      currentPeriodStart: new Date(sub.current_period_start * 1000),
      currentPeriodEnd: new Date(sub.current_period_end * 1000),
      seats: item?.quantity ?? null,
    },
  });
}
