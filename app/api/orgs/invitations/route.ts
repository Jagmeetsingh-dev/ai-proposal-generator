import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/db";
import { requireAuth } from "@/lib/guard";
import { ASSIGNABLE_ROLES, createInvitation } from "@/lib/orgs";
import { sendInvitationEmail } from "@/lib/email/templates";
import { recordAudit } from "@/lib/audit";

export async function GET() {
  const guard = await requireAuth("org:manage");
  if (!guard.ok) return guard.response;

  const items = await prisma.invitation.findMany({
    where: {
      organizationId: guard.orgId,
      acceptedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      email: true,
      role: true,
      createdAt: true,
      expiresAt: true,
    },
  });
  return NextResponse.json({ items });
}

const createSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  role: z.enum(ASSIGNABLE_ROLES).default("org:member"),
});

export async function POST(req: Request) {
  const guard = await requireAuth("org:manage");
  if (!guard.ok) return guard.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request." },
      { status: 400 }
    );
  }
  const { email, role } = parsed.data;

  const existingMember = await prisma.membership.findFirst({
    where: { organizationId: guard.orgId, user: { email } },
    select: { id: true },
  });
  if (existingMember) {
    return NextResponse.json(
      { error: "That person is already a member." },
      { status: 409 }
    );
  }

  const [org, inviter] = await Promise.all([
    prisma.organization.findUnique({
      where: { id: guard.orgId },
      select: { name: true },
    }),
    prisma.user.findUnique({
      where: { id: guard.userId },
      select: { email: true },
    }),
  ]);

  const token = await createInvitation({
    organizationId: guard.orgId,
    email,
    role,
    invitedById: guard.userId,
  });
  await sendInvitationEmail(email, {
    orgName: org?.name ?? "your team's workspace",
    inviterEmail: inviter?.email ?? "A teammate",
    role,
    token,
  });
  void recordAudit({
    orgId: guard.orgId,
    actorId: guard.userId,
    action: "invitation.create",
    entityType: "invitation",
    entityId: email,
    metadata: { role },
  });

  return NextResponse.json({ ok: true }, { status: 201 });
}
