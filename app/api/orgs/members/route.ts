import { NextResponse } from "next/server";

import { prisma } from "@/lib/db";
import { requireAuth } from "@/lib/guard";

// Any member of the active org can see who's in it.
export async function GET() {
  const guard = await requireAuth();
  if (!guard.ok) return guard.response;

  const members = await prisma.membership.findMany({
    where: { organizationId: guard.orgId },
    orderBy: { createdAt: "asc" },
    select: {
      role: true,
      createdAt: true,
      user: { select: { id: true, email: true, name: true } },
    },
  });

  return NextResponse.json({
    items: members.map((m) => ({
      userId: m.user.id,
      email: m.user.email,
      name: m.user.name,
      role: m.role,
      joinedAt: m.createdAt,
    })),
  });
}
