import { cookies } from "next/headers";

import * as Sentry from "@sentry/nextjs";

import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { createSession } from "@/lib/auth/session";
import { authErrorRedirect, postAuthRedirect } from "@/lib/auth/http";

interface GoogleUserInfo {
  sub: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
}

// Complete the Google flow: verify state, exchange the code (server-to-server
// over TLS — the userinfo response comes straight from Google, so no local
// JWT signature verification is needed), then find-or-create the user.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");

  const jar = cookies();
  const cookieState = jar.get("oauth_state")?.value;
  const verifier = jar.get("oauth_verifier")?.value;
  jar.set("oauth_state", "", { path: "/", maxAge: 0 });
  jar.set("oauth_verifier", "", { path: "/", maxAge: 0 });

  if (
    !code ||
    !state ||
    !cookieState ||
    !verifier ||
    state !== cookieState ||
    !env.GOOGLE_CLIENT_ID ||
    !env.GOOGLE_CLIENT_SECRET
  ) {
    return authErrorRedirect("/sign-in", "oauth");
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: `${env.NEXT_PUBLIC_APP_URL}/api/auth/google/callback`,
        grant_type: "authorization_code",
        code_verifier: verifier,
      }),
    });
    if (!tokenRes.ok) {
      console.error("[oauth] token exchange failed:", await tokenRes.text());
      return authErrorRedirect("/sign-in", "oauth");
    }
    const { access_token } = (await tokenRes.json()) as {
      access_token?: string;
    };
    if (!access_token) return authErrorRedirect("/sign-in", "oauth");

    const infoRes = await fetch(
      "https://openidconnect.googleapis.com/v1/userinfo",
      { headers: { Authorization: `Bearer ${access_token}` } }
    );
    if (!infoRes.ok) return authErrorRedirect("/sign-in", "oauth");
    const info = (await infoRes.json()) as GoogleUserInfo;
    if (!info.sub) return authErrorRedirect("/sign-in", "oauth");

    const email =
      info.email && info.email_verified ? info.email.toLowerCase() : null;

    // 1. Returning Google user; 2. link to an existing account by VERIFIED
    // email; 3. brand-new user (verified by Google when we have their email).
    let user = await prisma.user.findUnique({
      where: { googleId: info.sub },
      select: { id: true },
    });
    if (!user && email) {
      const byEmail = await prisma.user.findUnique({
        where: { email },
        select: { id: true, emailVerifiedAt: true },
      });
      if (byEmail) {
        user = await prisma.user.update({
          where: { id: byEmail.id },
          data: {
            googleId: info.sub,
            ...(byEmail.emailVerifiedAt ? {} : { emailVerifiedAt: new Date() }),
          },
          select: { id: true },
        });
      }
    }
    if (!user) {
      user = await prisma.user.create({
        data: {
          googleId: info.sub,
          email,
          name: info.name ?? null,
          emailVerifiedAt: email ? new Date() : null,
        },
        select: { id: true },
      });
    }

    await createSession(user.id);

    const packedRedirect = state.split(".")[1];
    const redirect = packedRedirect
      ? Buffer.from(packedRedirect, "base64url").toString() || null
      : null;
    return postAuthRedirect(user.id, redirect);
  } catch (err) {
    console.error("[oauth] callback failed:", err);
    Sentry.captureException(err);
    return authErrorRedirect("/sign-in", "oauth");
  }
}
