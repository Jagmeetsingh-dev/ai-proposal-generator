import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/db";
import { createAuthToken } from "@/lib/auth/tokens";
import { clientIp } from "@/lib/auth/http";
import { sendPasswordResetEmail } from "@/lib/email/templates";
import { limiter, rateKey } from "@/lib/ratelimit";

const schema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
});

// Always generic — this must not reveal whether an account exists. Also the
// path by which Google-only accounts add a password.
export async function POST(req: Request) {
  const rate = await limiter.limit(
    rateKey("auth:forgot-password", clientIp(req))
  );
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

  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email },
    select: { id: true },
  });
  if (user) {
    const token = await createAuthToken(
      "password_reset",
      parsed.data.email,
      user.id
    );
    await sendPasswordResetEmail(parsed.data.email, token);
  }

  return NextResponse.json({ ok: true });
}
