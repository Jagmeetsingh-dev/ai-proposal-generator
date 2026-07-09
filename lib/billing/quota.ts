// Quota enforcement + usage metering.
//
// `recordUsage` writes UsageEvent rows (they power the usage dashboard).
// `checkQuota` reads the org's plan (Subscription.planKey, default free) and
// aggregates the current period's usage against lib/billing/plans.ts limits.
import * as Sentry from "@sentry/nextjs";

import { prisma, toJson } from "@/lib/db";
import { planFor, type PlanLimits } from "@/lib/billing/plans";

export type Meter = "generation" | "chat_message" | "ai_action" | "export";

export interface QuotaResult {
  allowed: boolean;
  meter: Meter;
  used: number;
  limit: number | null;
}

const METER_LIMITS: Record<
  Meter,
  { limitKey: keyof PlanLimits; period: "month" | "day" }
> = {
  generation: { limitKey: "generationsPerMonth", period: "month" },
  ai_action: { limitKey: "aiActionsPerMonth", period: "month" },
  chat_message: { limitKey: "chatMessagesPerDay", period: "day" },
  export: { limitKey: "exportsPerMonth", period: "month" },
};

export function periodStart(period: "month" | "day", now = new Date()): Date {
  return period === "month"
    ? new Date(now.getFullYear(), now.getMonth(), 1)
    : new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export async function checkQuota(
  orgId: string,
  meter: Meter
): Promise<QuotaResult> {
  const { limitKey, period } = METER_LIMITS[meter];

  const subscription = await prisma.subscription.findUnique({
    where: { organizationId: orgId },
    select: { planKey: true },
  });
  const limit = planFor(subscription?.planKey)?.limits[limitKey] ?? null;
  if (limit === null) {
    return { allowed: true, meter, used: 0, limit: null };
  }

  const used = await prisma.usageEvent.aggregate({
    where: {
      organizationId: orgId,
      meter,
      createdAt: { gte: periodStart(period) },
    },
    _sum: { quantity: true },
  });
  const total = used._sum.quantity ?? 0;

  return { allowed: total < limit, meter, used: total, limit };
}

export async function recordUsage(
  orgId: string,
  userId: string,
  meter: Meter,
  quantity = 1,
  metadata?: Record<string, unknown>
): Promise<void> {
  try {
    await prisma.usageEvent.create({
      data: {
        organizationId: orgId,
        userId,
        meter,
        quantity,
        projectId:
          typeof metadata?.projectId === "string" ? metadata.projectId : null,
        metadata: metadata ? toJson(metadata) : undefined,
      },
    });
  } catch (err) {
    // Metering must never break the user-facing operation.
    console.error("[usage] failed to record:", err);
    Sentry.captureException(err);
  }
}
