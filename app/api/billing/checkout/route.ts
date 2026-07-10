import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { requireAuth } from "@/lib/guard";
import {
  ensureStripeCustomer,
  getStripe,
  priceForPlan,
  stripeEnabled,
} from "@/lib/billing/stripe";

export const runtime = "nodejs";

const bodySchema = z.object({ planKey: z.enum(["pro", "team"]) });

// Start a Stripe Checkout session for a paid plan. Plan changes are admin-only
// (org:manage). Orgs that already have a live Stripe subscription must use the
// billing portal instead — a second Checkout would double-subscribe them.
export async function POST(req: Request) {
  const guard = await requireAuth("org:manage");
  if (!guard.ok) return guard.response;

  if (!stripeEnabled) {
    return NextResponse.json(
      { error: "Billing is not configured." },
      { status: 501 }
    );
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid plan." }, { status: 400 });
  }
  const price = priceForPlan(parsed.data.planKey);
  if (!price) {
    return NextResponse.json({ error: "Invalid plan." }, { status: 400 });
  }

  const existing = await prisma.subscription.findUnique({
    where: { organizationId: guard.orgId },
    select: { stripeSubscriptionId: true },
  });
  if (existing?.stripeSubscriptionId) {
    return NextResponse.json(
      { error: "Use the billing portal to change an active subscription." },
      { status: 409 }
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: guard.userId },
    select: { email: true },
  });
  const customerId = await ensureStripeCustomer(guard.orgId, user?.email ?? null);

  const session = await getStripe().checkout.sessions.create({
    mode: "subscription",
    customer: customerId,
    line_items: [{ price, quantity: 1 }],
    client_reference_id: guard.orgId,
    subscription_data: { metadata: { organizationId: guard.orgId } },
    allow_promotion_codes: true,
    success_url: `${env.NEXT_PUBLIC_APP_URL}/billing?checkout=success`,
    cancel_url: `${env.NEXT_PUBLIC_APP_URL}/billing?checkout=canceled`,
  });

  return NextResponse.json({ url: session.url });
}
