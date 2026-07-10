import { NextResponse } from "next/server";

import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { requireAuth } from "@/lib/guard";
import { getStripe, stripeEnabled } from "@/lib/billing/stripe";

export const runtime = "nodejs";

// Open the Stripe billing portal (plan switches, cancellation, invoices,
// payment methods). Admin-only, and only for orgs that already checked out.
export async function POST() {
  const guard = await requireAuth("org:manage");
  if (!guard.ok) return guard.response;

  if (!stripeEnabled) {
    return NextResponse.json(
      { error: "Billing is not configured." },
      { status: 501 }
    );
  }

  const subscription = await prisma.subscription.findUnique({
    where: { organizationId: guard.orgId },
    select: { stripeCustomerId: true },
  });
  if (!subscription?.stripeCustomerId) {
    return NextResponse.json(
      { error: "No billing account yet — upgrade to a paid plan first." },
      { status: 404 }
    );
  }

  const session = await getStripe().billingPortal.sessions.create({
    customer: subscription.stripeCustomerId,
    return_url: `${env.NEXT_PUBLIC_APP_URL}/billing`,
  });

  return NextResponse.json({ url: session.url });
}
