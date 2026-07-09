import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/db";
import { dummyVerify, verifyPassword } from "@/lib/auth/crypto";
import { createSession } from "@/lib/auth/session";
import { createAuthToken } from "@/lib/auth/tokens";
import { clientIp } from "@/lib/auth/http";
import { sendVerificationEmail } from "@/lib/email/templates";
import { limiter, rateKey } from "@/lib/ratelimit";

const schema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

const GENERIC = "Invalid email or password.";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: GENERIC }, { status: 400 });
  }
  const { email, password } = parsed.data;

  for (const key of [clientIp(req), email]) {
    const rate = await limiter.limit(rateKey("auth:sign-in", key));
    if (!rate.success) {
      return NextResponse.json(
        { error: "Too many attempts. Try again shortly." },
        { status: 429 }
      );
    }
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, passwordHash: true, emailVerifiedAt: true },
  });

  // Timing safety: unknown email / passwordless account still costs one bcrypt.
  if (!user || !user.passwordHash) {
    await dummyVerify(password);
    return NextResponse.json({ error: GENERIC }, { status: 401 });
  }
  if (!(await verifyPassword(password, user.passwordHash))) {
    return NextResponse.json({ error: GENERIC }, { status: 401 });
  }

  if (!user.emailVerifiedAt) {
    const token = await createAuthToken("verify_email", email, user.id);
    await sendVerificationEmail(email, token);
    return NextResponse.json(
      { error: "Please verify your email — we just sent you a new link." },
      { status: 403 }
    );
  }

  await createSession(user.id);
  return NextResponse.json({ ok: true });
}
