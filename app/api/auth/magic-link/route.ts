import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/db";
import { createAuthToken } from "@/lib/auth/tokens";
import { clientIp, safeRedirect } from "@/lib/auth/http";
import { sendMagicLinkEmail } from "@/lib/email/templates";
import { limiter, rateKey } from "@/lib/ratelimit";

const schema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  redirect: z.string().optional(),
});

// Works for existing AND new emails (account is created on verify) — the
// response is always generic, so it can't enumerate accounts.
export async function POST(req: Request) {
  const rate = await limiter.limit(rateKey("auth:magic-link", clientIp(req)));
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

  const { email } = parsed.data;
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });
  const token = await createAuthToken("magic_link", email, user?.id);
  await sendMagicLinkEmail(
    email,
    token,
    safeRedirect(parsed.data.redirect) ?? undefined
  );

  return NextResponse.json({ ok: true });
}
