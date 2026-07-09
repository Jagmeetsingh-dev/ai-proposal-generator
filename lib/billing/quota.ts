// Quota seam + usage metering.
//
// `recordUsage` writes real UsageEvent rows from day one (they power the
// usage dashboard). `checkQuota` is the enforcement seam: every metered code
// path calls it before doing the work — plan limits are wired up in the
// billing phase, so today everything is allowed.
import * as Sentry from "@sentry/nextjs";

import { prisma, toJson } from "@/lib/db";

export type Meter = "generation" | "chat_message" | "ai_action" | "export";

export interface QuotaResult {
  allowed: boolean;
  meter: Meter;
  used?: number;
  limit?: number;
}

export async function checkQuota(
  _orgId: string,
  meter: Meter
): Promise<QuotaResult> {
  // Plan limits land with billing; the call sites are already in place.
  return { allowed: true, meter };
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
