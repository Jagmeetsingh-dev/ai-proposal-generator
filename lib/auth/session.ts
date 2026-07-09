// Hand-rolled cookie sessions.
//
// The cookie holds a raw 256-bit token; the Session row stores its SHA-256
// hash. Sessions live 30 days, sliding: any request more than 24h after the
// last recorded use extends the expiry (one DB write per session per day, not
// per request). Authorization (org + role) is read LIVE from the Membership
// table on every request — change a member's role and it applies on their
// next request, with no client-side caching to go stale.
//
// CSRF stance: the session cookie is sameSite=lax, so browsers never attach
// it to cross-site POSTs; every mutating route reads request.json() only
// (cross-site <form> posts can't produce application/json, and cross-origin
// fetch fails the CORS preflight Next never approves). The only GETs with
// side effects are single-use token consumers where the 256-bit token in the
// URL is itself the credential. No extra CSRF-token machinery is required.
import * as React from "react";
import { cookies, headers } from "next/headers";

import { prisma } from "@/lib/db";
import { hashToken, generateToken } from "@/lib/auth/crypto";

export const SESSION_COOKIE = "session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const REFRESH_AFTER_MS = 24 * 60 * 60 * 1000;

export interface SessionContext {
  sessionId: string;
  userId: string;
  email: string | null;
  name: string | null;
  /** Active organization — null when the user has no active/valid membership */
  orgId: string | null;
  /** Role in the active organization (e.g. "org:admin") */
  orgRole: string | null;
}

// Pure so it's trivially testable: refresh only when the last recorded use is
// old enough that one write per day covers it.
export function shouldRefreshSession(
  lastUsedAt: Date,
  now: Date = new Date()
): boolean {
  return now.getTime() - lastUsedAt.getTime() > REFRESH_AFTER_MS;
}

// Per-request memoized: layout, page, and any guards share one lookup.
// React.cache exists in Next's vendored React; plain React 18 (vitest) lacks
// it — fall back to the unmemoized function there.
const perRequest: <T extends (...args: never[]) => unknown>(fn: T) => T =
  (React as { cache?: <T>(fn: T) => T }).cache ?? ((fn) => fn);

export const getSessionContext = perRequest(
  async (): Promise<SessionContext | null> => {
    const raw = cookies().get(SESSION_COOKIE)?.value;
    if (!raw) return null;

    const session = await prisma.session.findUnique({
      where: { tokenHash: hashToken(raw) },
      select: {
        id: true,
        userId: true,
        activeOrganizationId: true,
        expiresAt: true,
        lastUsedAt: true,
        user: { select: { email: true, name: true } },
      },
    });
    if (!session || session.expiresAt <= new Date()) return null;

    let orgId = session.activeOrganizationId;
    let orgRole: string | null = null;
    if (orgId) {
      const membership = await prisma.membership.findUnique({
        where: {
          userId_organizationId: {
            userId: session.userId,
            organizationId: orgId,
          },
        },
        select: { role: true },
      });
      if (membership) {
        orgRole = membership.role;
      } else {
        orgId = null; // removed from the org — active org is no longer valid
      }
    }

    if (shouldRefreshSession(session.lastUsedAt)) {
      await prisma.session
        .update({
          where: { id: session.id },
          data: {
            lastUsedAt: new Date(),
            expiresAt: new Date(Date.now() + SESSION_TTL_MS),
          },
        })
        .catch(() => undefined);
      try {
        setSessionCookie(raw); // re-stamp maxAge; throws inside RSC render
      } catch {
        // Fine — the next route-handler request re-stamps it.
      }
    }

    return {
      sessionId: session.id,
      userId: session.userId,
      email: session.user.email,
      name: session.user.name,
      orgId,
      orgRole,
    };
  }
);

// Route handlers only (cookies().set is illegal during RSC render).
export async function createSession(
  userId: string,
  opts?: { activeOrganizationId?: string | null }
): Promise<void> {
  const { token, tokenHash } = generateToken();

  let activeOrganizationId = opts?.activeOrganizationId ?? null;
  if (activeOrganizationId === null) {
    const first = await prisma.membership.findFirst({
      where: { userId },
      orderBy: { createdAt: "asc" },
      select: { organizationId: true },
    });
    activeOrganizationId = first?.organizationId ?? null;
  }

  const h = headers();
  await prisma.session.create({
    data: {
      tokenHash,
      userId,
      activeOrganizationId,
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
      ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
      userAgent: h.get("user-agent")?.slice(0, 255) ?? null,
    },
  });
  setSessionCookie(token);
}

export function setSessionCookie(token: string): void {
  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  });
}

export async function destroySession(): Promise<void> {
  const raw = cookies().get(SESSION_COOKIE)?.value;
  if (raw) {
    await prisma.session
      .deleteMany({ where: { tokenHash: hashToken(raw) } })
      .catch(() => undefined);
  }
  cookies().set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
}

export async function setActiveOrganization(
  sessionId: string,
  organizationId: string | null
): Promise<void> {
  await prisma.session.update({
    where: { id: sessionId },
    data: { activeOrganizationId: organizationId },
  });
}
