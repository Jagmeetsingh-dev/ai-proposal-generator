import { NextResponse } from "next/server";
import type Stripe from "stripe";

import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { getStripe, syncStripeSubscription } from "@/lib/billing/stripe";

export const runtime = "nodejs";

// Stripe → Subscription row sync. Unauthenticated by design: authenticity
// comes from the signature check against STRIPE_WEBHOOK_SECRET.
//
// Events to enable on the endpoint: checkout.session.completed,
// customer.subscription.updated, customer.subscription.deleted.

async function orgIdForSubscription(sub: Stripe.Subscription): Promise<string | null> {
  if (sub.metadata?.organizationId) return sub.metadata.organizationId;
  const customerId =
    typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  const row = await prisma.subscription.findUnique({
    where: { stripeCustomerId: customerId },
    select: { organizationId: true },
  });
  return row?.organizationId ?? null;
}

export async function POST(req: Request) {
  if (!env.STRIPE_SECRET_KEY || !env.STRIPE_WEBHOOK_SECRET) {
    return NextResponse.json(
      { error: "Billing is not configured." },
      { status: 501 }
    );
  }

  const signature = req.headers.get("stripe-signature") ?? "";
  const payload = await req.text();

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(
      payload,
      signature,
      env.STRIPE_WEBHOOK_SECRET
    );
  } catch {
    return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object;
      const orgId = session.client_reference_id;
      const subId =
        typeof session.subscription === "string"
          ? session.subscription
          : session.subscription?.id;
      if (orgId && subId) {
        const sub = await getStripe().subscriptions.retrieve(subId);
        await syncStripeSubscription(orgId, sub);
      }
      break;
    }
    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      const sub = event.data.object;
      const orgId = await orgIdForSubscription(sub);
      if (orgId) await syncStripeSubscription(orgId, sub);
      break;
    }
    default:
      break;
  }

  return NextResponse.json({ received: true });
}
