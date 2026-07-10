"use client";

import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import type { PlanKey } from "@/lib/billing/plans";

interface PlanCtaProps {
  planKey: PlanKey;
  planName: string;
  isCurrent: boolean;
  canManage: boolean; // caller has org:manage
  billingEnabled: boolean; // Stripe env configured
  hasStripeSub: boolean; // org has a live Stripe subscription
}

// One call-to-action per plan card. All plan changes for an org with a live
// Stripe subscription go through the billing portal (Checkout would create a
// second subscription); first-time upgrades go through Checkout.
export function PlanCta({
  planKey,
  planName,
  isCurrent,
  canManage,
  billingEnabled,
  hasStripeSub,
}: PlanCtaProps) {
  const [busy, setBusy] = useState(false);

  async function redirectTo(endpoint: string, body?: object) {
    setBusy(true);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = (await res.json().catch(() => ({}))) as {
        url?: string;
        error?: string;
      };
      if (!res.ok || !data.url) {
        throw new Error(data.error ?? "Something went wrong.");
      }
      window.location.assign(data.url);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
      setBusy(false);
    }
  }

  if (!billingEnabled) {
    return (
      <Button className="w-full" variant={isCurrent ? "outline" : "default"} disabled>
        {isCurrent ? `You're on ${planName}` : "Upgrade — coming soon"}
      </Button>
    );
  }

  if (isCurrent) {
    if (hasStripeSub && canManage) {
      return (
        <Button
          className="w-full"
          variant="outline"
          disabled={busy}
          onClick={() => redirectTo("/api/billing/portal")}
        >
          Manage billing
        </Button>
      );
    }
    return (
      <Button className="w-full" variant="outline" disabled>
        You're on {planName}
      </Button>
    );
  }

  if (!canManage) {
    return (
      <Button className="w-full" disabled>
        Admins can change plans
      </Button>
    );
  }

  if (hasStripeSub) {
    return (
      <Button
        className="w-full"
        variant="outline"
        disabled={busy}
        onClick={() => redirectTo("/api/billing/portal")}
      >
        Switch in billing portal
      </Button>
    );
  }

  if (planKey === "free") {
    // No Stripe subscription and Free isn't current: nothing to buy or cancel.
    return (
      <Button className="w-full" variant="outline" disabled>
        Included with every account
      </Button>
    );
  }

  return (
    <Button
      className="w-full"
      disabled={busy}
      onClick={() => redirectTo("/api/billing/checkout", { planKey })}
    >
      Upgrade to {planName}
    </Button>
  );
}
