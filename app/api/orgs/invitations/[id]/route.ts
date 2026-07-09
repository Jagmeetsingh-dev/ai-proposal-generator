import { NextResponse } from "next/server";

import { prisma } from "@/lib/db";
import { requireAuth } from "@/lib/guard";

export async function DELETE(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const guard = await requireAuth("org:manage");
  if (!guard.ok) return guard.response;

  // Scoped delete: an invitation id from another org reads as "not found".
  const deleted = await prisma.invitation.deleteMany({
    where: { id: params.id, organizationId: guard.orgId },
  });
  if (deleted.count === 0) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
