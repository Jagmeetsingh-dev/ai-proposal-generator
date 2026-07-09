// Public auth surface for server code. `@/lib/auth` resolves here — the
// same specifier the codebase used before the hand-rolled cutover, so
// call sites (lib/project.ts, workspace pages) did not change.
import "server-only";
import { redirect } from "next/navigation";

import {
  getSessionContext,
  setActiveOrganization,
  type SessionContext,
} from "@/lib/auth/session";
import { prisma } from "@/lib/db";

export { getSessionContext } from "@/lib/auth/session";

// Same signature + throw semantics as the pre-cutover version: data-layer
// code treats a missing session/org as an exceptional state.
export async function getAuthContext(): Promise<{
  userId: string;
  orgId: string;
}> {
  const ctx = await getSessionContext();
  if (!ctx) throw new Error("Not authenticated.");
  if (!ctx.orgId) {
    throw new Error("No active organization. Create or select one to continue.");
  }
  return { userId: ctx.userId, orgId: ctx.orgId };
}

export interface WorkspaceContext extends SessionContext {
  orgId: string;
  orgRole: string;
}

// Page-level gate: guarantees a signed-in user WITH an active organization.
// Signed out → /sign-in. No active org but memberships exist → activate the
// oldest one. No memberships at all → /onboarding.
export async function requireWorkspace(): Promise<WorkspaceContext> {
  const ctx = await getSessionContext();
  if (!ctx) redirect("/sign-in");

  if (ctx.orgId && ctx.orgRole) {
    return ctx as WorkspaceContext;
  }

  const first = await prisma.membership.findFirst({
    where: { userId: ctx.userId },
    orderBy: { createdAt: "asc" },
    select: { organizationId: true, role: true },
  });
  if (!first) redirect("/onboarding");

  await setActiveOrganization(ctx.sessionId, first.organizationId);
  return { ...ctx, orgId: first.organizationId, orgRole: first.role };
}
