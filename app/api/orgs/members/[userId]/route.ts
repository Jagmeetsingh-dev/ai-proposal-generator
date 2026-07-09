import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/db";
import { requireAuth } from "@/lib/guard";
import { ASSIGNABLE_ROLES, isLastAdmin } from "@/lib/orgs";
import { recordAudit } from "@/lib/audit";

const LAST_ADMIN_ERROR =
  "An organization must keep at least one admin.";

const patchSchema = z.object({
  role: z.enum(ASSIGNABLE_ROLES),
});

export async function PATCH(
  req: Request,
  { params }: { params: { userId: string } }
) {
  const guard = await requireAuth("org:manage");
  if (!guard.ok) return guard.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const membership = await prisma.membership.findUnique({
    where: {
      userId_organizationId: {
        userId: params.userId,
        organizationId: guard.orgId,
      },
    },
    select: { id: true, role: true },
  });
  if (!membership) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  // Demoting the last admin would orphan the org.
  if (
    membership.role === "org:admin" &&
    parsed.data.role !== "org:admin" &&
    (await isLastAdmin(guard.orgId, params.userId))
  ) {
    return NextResponse.json({ error: LAST_ADMIN_ERROR }, { status: 409 });
  }

  await prisma.membership.update({
    where: { id: membership.id },
    data: { role: parsed.data.role },
  });
  void recordAudit({
    orgId: guard.orgId,
    actorId: guard.userId,
    action: "member.role_change",
    entityType: "membership",
    entityId: params.userId,
    metadata: { role: parsed.data.role },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: Request,
  { params }: { params: { userId: string } }
) {
  // Removing others needs org:manage; leaving yourself does not.
  const guard = await requireAuth();
  if (!guard.ok) return guard.response;

  const removingSelf = params.userId === guard.userId;
  if (!removingSelf) {
    const managed = await requireAuth("org:manage");
    if (!managed.ok) return managed.response;
  }

  const membership = await prisma.membership.findUnique({
    where: {
      userId_organizationId: {
        userId: params.userId,
        organizationId: guard.orgId,
      },
    },
    select: { id: true },
  });
  if (!membership) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  if (await isLastAdmin(guard.orgId, params.userId)) {
    return NextResponse.json({ error: LAST_ADMIN_ERROR }, { status: 409 });
  }

  await prisma.membership.delete({ where: { id: membership.id } });
  // If the removed user had this org active, their next request drops it
  // automatically (getSessionContext validates membership live).
  void recordAudit({
    orgId: guard.orgId,
    actorId: guard.userId,
    action: removingSelf ? "member.leave" : "member.remove",
    entityType: "membership",
    entityId: params.userId,
  });

  return NextResponse.json({ ok: true });
}
