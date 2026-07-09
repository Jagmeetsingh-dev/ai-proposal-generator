import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/db";
import { getSessionContext, setActiveOrganization } from "@/lib/auth/session";

const schema = z.object({ organizationId: z.string().min(1) });

export async function POST(req: Request) {
  const ctx = await getSessionContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  // Membership check keeps org ids un-enumerable: not a member reads as 404.
  const membership = await prisma.membership.findUnique({
    where: {
      userId_organizationId: {
        userId: ctx.userId,
        organizationId: parsed.data.organizationId,
      },
    },
    select: { id: true },
  });
  if (!membership) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  await setActiveOrganization(ctx.sessionId, parsed.data.organizationId);
  return NextResponse.json({ ok: true });
}
