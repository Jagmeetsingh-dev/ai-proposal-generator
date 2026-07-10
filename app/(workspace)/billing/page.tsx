import { Check, Lock } from "lucide-react";

import { prisma } from "@/lib/db";
import { getAuthContext, requireWorkspace } from "@/lib/auth";
import { roleCan } from "@/lib/permissions";
import { PLANS, planFor } from "@/lib/billing/plans";
import { stripeEnabled } from "@/lib/billing/stripe";
import { PlanCta } from "./plan-cta";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Billing — Proposal Generator",
};

function limitLine(value: number | null, label: string): string {
  return `${value === null ? "Unlimited" : value} ${label}`;
}

export default async function BillingPage() {
  const { orgId } = await getAuthContext();
  const { orgRole } = await requireWorkspace();

  if (!roleCan(orgRole, "billing:view")) {
    return (
      <main className="mx-auto max-w-5xl px-6 py-8">
        <h1 className="mb-6 text-2xl font-semibold tracking-tight">Billing</h1>
        <EmptyState
          icon={Lock}
          title="Admins only"
          description="Billing is managed by your organization's admins and managers."
        />
      </main>
    );
  }

  const subscription = await prisma.subscription.findUnique({
    where: { organizationId: orgId },
    select: { planKey: true, status: true, stripeSubscriptionId: true },
  });
  const current = planFor(subscription?.planKey);
  const canManage = roleCan(orgRole, "org:manage");
  const hasStripeSub = Boolean(subscription?.stripeSubscriptionId);

  return (
    <main className="mx-auto max-w-5xl px-6 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Billing</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {stripeEnabled
            ? "Your plan and what it includes. Upgrades take effect immediately."
            : "Your plan and what it includes. Payments arrive soon — everything is free while we build."}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {Object.values(PLANS).map((plan) => {
          const isCurrent = plan.key === current.key;
          return (
            <Card
              key={plan.key}
              className={cn(isCurrent && "border-primary/50 shadow-raised")}
            >
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>{plan.name}</CardTitle>
                  {isCurrent && <Badge>Current plan</Badge>}
                </div>
                <CardDescription>{plan.blurb}</CardDescription>
                <p className="pt-1 text-2xl font-semibold tracking-tight">
                  {plan.priceMonthly === 0
                    ? "Free"
                    : plan.priceMonthly === null
                      ? "Custom"
                      : `$${plan.priceMonthly}`}
                  {plan.priceMonthly ? (
                    <span className="text-sm font-normal text-muted-foreground">
                      /month
                    </span>
                  ) : null}
                </p>
              </CardHeader>
              <CardContent className="space-y-2">
                {[
                  limitLine(plan.limits.generationsPerMonth, "document generations / mo"),
                  limitLine(plan.limits.aiActionsPerMonth, "AI actions / mo"),
                  limitLine(plan.limits.chatMessagesPerDay, "chat messages / day"),
                  limitLine(plan.limits.exportsPerMonth, "exports / mo"),
                  limitLine(plan.limits.seats, "team members"),
                ].map((line) => (
                  <p key={line} className="flex items-center gap-2 text-sm">
                    <Check className="h-3.5 w-3.5 shrink-0 text-success" />
                    {line}
                  </p>
                ))}
                <div className="pt-3">
                  <PlanCta
                    planKey={plan.key}
                    planName={plan.name}
                    isCurrent={isCurrent}
                    canManage={canManage}
                    billingEnabled={stripeEnabled}
                    hasStripeSub={hasStripeSub}
                  />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </main>
  );
}
