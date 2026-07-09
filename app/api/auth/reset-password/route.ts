import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/auth/crypto";
import { consumeAuthToken } from "@/lib/auth/tokens";
import { createSession } from "@/lib/auth/session";

const schema = z.object({
  token: z.string().min(1),
  password: z.string().min(8, "Use at least 8 characters").max(200),
});

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request." },
      { status: 400 }
    );
  }

  const consumed = await consumeAuthToken("password_reset", parsed.data.token);
  if (!consumed) {
    return NextResponse.json(
      { error: "This reset link is invalid or has expired. Request a new one." },
      { status: 400 }
    );
  }

  const user = consumed.userId
    ? await prisma.user.findUnique({ where: { id: consumed.userId }, select: { id: true } })
    : await prisma.user.findUnique({ where: { email: consumed.email }, select: { id: true } });
  if (!user) {
    return NextResponse.json(
      { error: "This reset link is invalid or has expired. Request a new one." },
      { status: 400 }
    );
  }

  const passwordHash = await hashPassword(parsed.data.password);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash, emailVerifiedAt: new Date() },
  });

  // A password reset revokes every existing session, then signs in fresh.
  await prisma.session.deleteMany({ where: { userId: user.id } });
  await createSession(user.id);

  return NextResponse.json({ ok: true });
}
