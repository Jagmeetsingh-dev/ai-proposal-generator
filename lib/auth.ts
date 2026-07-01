import "server-only";
import { auth, currentUser, clerkClient } from "@clerk/nextjs/server";

import { prisma } from "@/lib/db";

/**
 * Mirrors the current Clerk identity into local tables so app data can FK to
 * orgs and be queried locally. Clerk stays the source of truth for identity;
 * these rows are a thin cache of IDs + minimal metadata, upserted on
 * authenticated requests.
 *
 * Call from any Server Component / route handler. No-ops when signed out, and
 * only mirrors the org/membership when an organization is active.
 */
export async function syncClerkToDb(): Promise<
  { userId: string; orgId: string | null } | null
> {
  const { userId, orgId, orgRole } = await auth();
  if (!userId) return null;

  const user = await currentUser();
  const email =
    user?.emailAddresses.find((e) => e.id === user.primaryEmailAddressId)
      ?.emailAddress ??
    user?.emailAddresses[0]?.emailAddress ??
    null;

  await prisma.user.upsert({
    where: { id: userId },
    create: { id: userId, email },
    update: { email },
  });

  if (orgId) {
    let name: string | null = null;
    try {
      const client = await clerkClient();
      const org = await client.organizations.getOrganization({
        organizationId: orgId,
      });
      name = org.name ?? null;
    } catch {
      // Non-fatal: keep the mirror row even if the org lookup fails.
    }

    await prisma.organization.upsert({
      where: { id: orgId },
      create: { id: orgId, name },
      update: { name },
    });

    await prisma.membership.upsert({
      where: { userId_organizationId: { userId, organizationId: orgId } },
      create: { userId, organizationId: orgId, role: orgRole ?? "member" },
      update: { role: orgRole ?? "member" },
    });
  }

  return { userId, orgId: orgId ?? null };
}

/**
 * Returns the authenticated caller's identity + active organization for
 * tenant-scoped data access. Throws if unauthenticated or if no organization is
 * active. (clerkMiddleware already blocks unauthenticated requests to app and
 * API routes, so in practice this enforces that an org has been selected.)
 */
export async function getAuthContext(): Promise<{
  userId: string;
  orgId: string;
}> {
  const { userId, orgId } = await auth();
  if (!userId) throw new Error("Not authenticated.");
  if (!orgId) {
    throw new Error("No active organization. Create or select one to continue.");
  }
  return { userId, orgId };
}
