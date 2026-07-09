import { NextResponse } from "next/server";

import { prisma } from "@/lib/db";
import { getSessionContext } from "@/lib/auth/session";
import { roleCan, type Permission } from "@/lib/permissions";

/**
 * Shared authorization guard for API route handlers.
 *
 *   - Unauthenticated / no active org          -> 401
 *   - Target project outside the caller's org  -> 404 (so ids can't be enumerated)
 *   - In the org but lacking the permission     -> 403 (a genuine authz failure)
 *
 * Roles come LIVE from the Membership table via getSessionContext(), so a
 * role change takes effect on the member's very next request.
 *
 * Error bodies keep the existing `{ error: string }` shape the client parses.
 */

type Ok = { ok: true; userId: string; orgId: string };
type Fail = { ok: false; response: NextResponse };
export type GuardResult = Ok | Fail;

function fail(error: string, status: number): Fail {
  return { ok: false, response: NextResponse.json({ error }, { status }) };
}

// Authenticated caller with an active org (and, if given, the permission), or 401/403.
export async function requireAuth(permission?: Permission): Promise<GuardResult> {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.orgId || !ctx.orgRole) return fail("Unauthorized.", 401);
  const userId = ctx.userId;
  const orgId = ctx.orgId;
  const orgRole = ctx.orgRole;
  if (permission && !roleCan(orgRole, permission)) return fail("Forbidden.", 403);
  return { ok: true, userId, orgId };
}

// Authenticated caller whose org owns `chatId`, with the permission, or
// 401 / 404 / 403. Same 404-before-403 ordering as requireProjectAccess so a
// cross-org chat id can never be distinguished from a permission failure.
export async function requireChatAccess(
  chatId: string,
  permission?: Permission
): Promise<GuardResult> {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.orgId || !ctx.orgRole) return fail("Unauthorized.", 401);
  const userId = ctx.userId;
  const orgId = ctx.orgId;
  const orgRole = ctx.orgRole;

  const owned = await prisma.chat.findFirst({
    where: { id: chatId, organizationId: orgId },
    select: { id: true },
  });
  if (!owned) return fail("Not found.", 404);

  if (permission && !roleCan(orgRole, permission)) return fail("Forbidden.", 403);

  return { ok: true, userId, orgId };
}

// Authenticated caller whose org owns `documentId`, with the permission —
// same contract and 404-before-403 ordering as the other access guards.
export async function requireDocumentAccess(
  documentId: string,
  permission?: Permission
): Promise<GuardResult> {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.orgId || !ctx.orgRole) return fail("Unauthorized.", 401);
  const userId = ctx.userId;
  const orgId = ctx.orgId;
  const orgRole = ctx.orgRole;

  const owned = await prisma.document.findFirst({
    where: { id: documentId, organizationId: orgId },
    select: { id: true },
  });
  if (!owned) return fail("Not found.", 404);

  if (permission && !roleCan(orgRole, permission)) return fail("Forbidden.", 403);

  return { ok: true, userId, orgId };
}

// Authenticated caller that owns `projectId` (same org) with the permission,
// or 401 / 404 / 403. Ownership (404) is checked before the permission (403) so a
// cross-org id can never be distinguished from a permission failure.
export async function requireProjectAccess(
  projectId: string,
  permission?: Permission
): Promise<GuardResult> {
  const ctx = await getSessionContext();
  if (!ctx || !ctx.orgId || !ctx.orgRole) return fail("Unauthorized.", 401);
  const userId = ctx.userId;
  const orgId = ctx.orgId;
  const orgRole = ctx.orgRole;

  const owned = await prisma.project.findFirst({
    where: { id: projectId, organizationId: orgId },
    select: { id: true },
  });
  if (!owned) return fail("Not found.", 404);

  if (permission && !roleCan(orgRole, permission)) return fail("Forbidden.", 403);

  return { ok: true, userId, orgId };
}
