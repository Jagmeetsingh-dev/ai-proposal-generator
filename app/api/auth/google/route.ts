import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { env } from "@/lib/env";
import { authErrorRedirect, safeRedirect } from "@/lib/auth/http";

// Start the Google OAuth authorization-code flow (with PKCE + state cookie).
// The redirect path survives the round-trip packed into the state value:
// "<nonce>.<base64url(path)>".
export async function GET(req: Request) {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    return authErrorRedirect("/sign-in", "oauth_unconfigured");
  }

  const redirect =
    safeRedirect(new URL(req.url).searchParams.get("redirect")) ?? "";
  const nonce = randomBytes(16).toString("base64url");
  const state = `${nonce}.${Buffer.from(redirect).toString("base64url")}`;

  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");

  const cookieOpts = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 600,
  };
  cookies().set("oauth_state", state, cookieOpts);
  cookies().set("oauth_verifier", verifier, cookieOpts);

  const authorize = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authorize.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
  authorize.searchParams.set(
    "redirect_uri",
    `${env.NEXT_PUBLIC_APP_URL}/api/auth/google/callback`
  );
  authorize.searchParams.set("response_type", "code");
  authorize.searchParams.set("scope", "openid email profile");
  authorize.searchParams.set("state", state);
  authorize.searchParams.set("code_challenge", challenge);
  authorize.searchParams.set("code_challenge_method", "S256");

  return NextResponse.redirect(authorize);
}
