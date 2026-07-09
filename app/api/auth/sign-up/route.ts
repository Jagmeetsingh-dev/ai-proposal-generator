import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/auth/crypto";
import { createAuthToken } from "@/lib/auth/tokens";
import { clientIp, safeRedirect } from "@/lib/auth/http";
import { sendVerificationEmail } from "@/lib/email/templates";
import { limiter, rateKey } from "@/lib/ratelimit";

const schema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(8, "Use at least 8 characters").max(200),
  name: z.string().trim().max(80).optional(),
  redirect: z.string().optional(),
});

export async function POST(req: Request) {
  const rate = await limiter.limit(rateKey("auth:sign-up", clientIp(req)));
  if (!rate.success) {
    return NextResponse.json(
      { error: "Too many attempts. Try again shortly." },
      { status: 429 }
    );
  }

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
  const { email, password, name } = parsed.data;
  const redirect = safeRedirect(parsed.data.redirect) ?? undefined;

  // Existing email (any kind of account) → same generic response as success,
  // so this endpoint can't be used to enumerate accounts. A Google-only user
  // adds a password via "forgot password" instead.
  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (!existing) {
    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({
      data: { email, name: name || null, passwordHash },
      select: { id: true },
    });
    const token = await createAuthToken("verify_email", email, user.id);
    await sendVerificationEmail(email, token, redirect);
  }

  return NextResponse.json({ ok: true });
}
