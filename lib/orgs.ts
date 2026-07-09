// Organization lifecycle: creation, membership, invitations.
import { prisma } from "@/lib/db";
import { generateToken, hashToken } from "@/lib/auth/crypto";

export const ASSIGNABLE_ROLES = [
  "org:admin",
  "org:manager",
  "org:member",
  "org:viewer",
] as const;

export const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export async function createOrganizationForUser(
  userId: string,
  name: string
): Promise<{ id: string; name: string }> {
  return prisma.$transaction(async (tx) => {
    const org = await tx.organization.create({
      data: { name },
      select: { id: true, name: true },
    });
    await tx.membership.create({
      data: { userId, organizationId: org.id, role: "org:admin" },
    });
    return { id: org.id, name: org.name ?? name };
  });
}

export async function listUserOrganizations(
  userId: string
): Promise<{ id: string; name: string | null; role: string }[]> {
  const memberships = await prisma.membership.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    select: {
      role: true,
      organization: { select: { id: true, name: true } },
    },
  });
  return memberships.map((m) => ({
    id: m.organization.id,
    name: m.organization.name,
    role: m.role,
  }));
}

// Returns the RAW token for the emailed link; only its hash is stored.
export async function createInvitation(opts: {
  organizationId: string;
  email: string;
  role: string;
  invitedById: string;
}): Promise<string> {
  const { token, tokenHash } = generateToken();
  await prisma.invitation.create({
    data: {
      organizationId: opts.organizationId,
      email: opts.email.toLowerCase(),
      role: opts.role,
      tokenHash,
      invitedById: opts.invitedById,
      expiresAt: new Date(Date.now() + INVITATION_TTL_MS),
    },
  });
  return token;
}

export type AcceptInvitationResult =
  | { ok: true; organizationId: string; role: string }
  | { ok: false; reason: "invalid" | "email_mismatch" };

// The invited email must match the signed-in user's email (case-insensitive).
// The claim itself is an atomic conditional update — a token can only ever be
// accepted once, even under concurrent requests.
export async function acceptInvitation(
  userId: string,
  userEmail: string | null,
  rawToken: string
): Promise<AcceptInvitationResult> {
  const tokenHash = hashToken(rawToken);
  const invitation = await prisma.invitation.findUnique({
    where: { tokenHash },
    select: {
      email: true,
      role: true,
      organizationId: true,
      expiresAt: true,
      acceptedAt: true,
    },
  });
  if (
    !invitation ||
    invitation.acceptedAt ||
    invitation.expiresAt <= new Date()
  ) {
    return { ok: false, reason: "invalid" };
  }
  if (
    !userEmail ||
    invitation.email.toLowerCase() !== userEmail.toLowerCase()
  ) {
    return { ok: false, reason: "email_mismatch" };
  }

  const claimed = await prisma.invitation.updateMany({
    where: { tokenHash, acceptedAt: null, expiresAt: { gt: new Date() } },
    data: { acceptedAt: new Date() },
  });
  if (claimed.count !== 1) return { ok: false, reason: "invalid" };

  await prisma.membership.upsert({
    where: {
      userId_organizationId: {
        userId,
        organizationId: invitation.organizationId,
      },
    },
    create: {
      userId,
      organizationId: invitation.organizationId,
      role: invitation.role,
    },
    update: {}, // already a member — keep the existing role
  });

  return {
    ok: true,
    organizationId: invitation.organizationId,
    role: invitation.role,
  };
}

// Accept by invitation id — for invitations surfaced in-app (onboarding).
// Authorization: the signed-in user's email must match the invited email;
// that is the same proof the emailed token provides.
export async function acceptInvitationById(
  userId: string,
  userEmail: string | null,
  invitationId: string
): Promise<AcceptInvitationResult> {
  const invitation = await prisma.invitation.findUnique({
    where: { id: invitationId },
    select: {
      email: true,
      role: true,
      organizationId: true,
      expiresAt: true,
      acceptedAt: true,
    },
  });
  if (
    !invitation ||
    invitation.acceptedAt ||
    invitation.expiresAt <= new Date()
  ) {
    return { ok: false, reason: "invalid" };
  }
  if (
    !userEmail ||
    invitation.email.toLowerCase() !== userEmail.toLowerCase()
  ) {
    return { ok: false, reason: "email_mismatch" };
  }

  const claimed = await prisma.invitation.updateMany({
    where: { id: invitationId, acceptedAt: null, expiresAt: { gt: new Date() } },
    data: { acceptedAt: new Date() },
  });
  if (claimed.count !== 1) return { ok: false, reason: "invalid" };

  await prisma.membership.upsert({
    where: {
      userId_organizationId: {
        userId,
        organizationId: invitation.organizationId,
      },
    },
    create: {
      userId,
      organizationId: invitation.organizationId,
      role: invitation.role,
    },
    update: {},
  });

  return {
    ok: true,
    organizationId: invitation.organizationId,
    role: invitation.role,
  };
}

// An org must always keep at least one admin.
export async function isLastAdmin(
  organizationId: string,
  userId: string
): Promise<boolean> {
  const membership = await prisma.membership.findUnique({
    where: { userId_organizationId: { userId, organizationId } },
    select: { role: true },
  });
  if (membership?.role !== "org:admin") return false;

  const admins = await prisma.membership.count({
    where: { organizationId, role: "org:admin" },
  });
  return admins <= 1;
}
