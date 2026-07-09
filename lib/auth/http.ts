// Small HTTP helpers shared by the auth routes.
import { NextResponse } from "next/server";

import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

// Only allow same-app relative paths ("/x") — never protocol-relative ("//x")
// or absolute URLs, so emailed/query redirects can't become open redirects.
export function safeRedirect(path: string | null | undefined): string | null {
  if (!path || !path.startsWith("/") || path.startsWith("//")) return null;
  return path;
}

export function clientIp(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown"
  );
}

// After any successful authentication: honor a safe redirect, else land on
// the dashboard (has an org) or onboarding (doesn't).
export async function postAuthRedirect(
  userId: string,
  redirect?: string | null
): Promise<NextResponse> {
  const safe = safeRedirect(redirect);
  let target = safe;
  if (!target) {
    const membership = await prisma.membership.findFirst({
      where: { userId },
      select: { id: true },
    });
    target = membership ? "/dashboard" : "/onboarding";
  }
  return NextResponse.redirect(new URL(target, env.NEXT_PUBLIC_APP_URL));
}

export function authErrorRedirect(page: string, code: string): NextResponse {
  return NextResponse.redirect(
    new URL(`${page}?error=${code}`, env.NEXT_PUBLIC_APP_URL)
  );
}
