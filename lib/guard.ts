import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";

import { prisma } from "@/lib/db";

/**
 * Shared authorization guard for API route handlers.
 *
 *   - Unauthenticated / no active org  -> 401
 *   - Authenticated but the target project is outside the caller's org -> 404
 *     (404 rather than 403 so project ids can't be enumerated).
 *
 * Error bodies keep the existing `{ error: string }` shape the client already
 * parses (BriefForm / ProjectWorkspace read `payload.error` as a string). The
 * `{ error: { code, message } }` envelope was intentionally deferred to avoid a
 * risky client-side ripple.
 */

type Ok = { ok: true; userId: string; orgId: string };
type Fail = { ok: false; response: NextResponse };
export type GuardResult = Ok | Fail;

function unauthorized(): Fail {
  return {
    ok: false,
    response: NextResponse.json({ error: "Unauthorized." }, { status: 401 }),
  };
}

function notFound(): Fail {
  return {
    ok: false,
    response: NextResponse.json({ error: "Not found." }, { status: 404 }),
  };
}

// Authenticated caller with an active organization, or a 401.
export async function requireAuth(): Promise<GuardResult> {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) return unauthorized();
  return { ok: true, userId, orgId };
}

// Authenticated caller that owns `projectId` (same org), or 401 / 404.
export async function requireProjectAccess(
  projectId: string
): Promise<GuardResult> {
  const authed = await requireAuth();
  if (!authed.ok) return authed;

  const owned = await prisma.project.findFirst({
    where: { id: projectId, organizationId: authed.orgId },
    select: { id: true },
  });
  if (!owned) return notFound();

  return { ok: true, userId: authed.userId, orgId: authed.orgId };
}
