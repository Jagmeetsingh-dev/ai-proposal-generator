// Audit trail for role-sensitive and destructive actions. Best-effort by
// design: an audit failure must never break the user-facing operation.
import * as Sentry from "@sentry/nextjs";

import { prisma, toJson } from "@/lib/db";

export async function recordAudit(opts: {
  orgId: string;
  actorId: string;
  action: string; // e.g. "project.create", "document.restore", "chat.delete"
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        organizationId: opts.orgId,
        actorId: opts.actorId,
        action: opts.action,
        entityType: opts.entityType,
        entityId: opts.entityId,
        metadata: opts.metadata ? toJson(opts.metadata) : undefined,
      },
    });
  } catch (err) {
    console.error("[audit] failed to record:", err);
    Sentry.captureException(err);
  }
}
