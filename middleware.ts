import { NextResponse, type NextRequest } from "next/server";

// Optimistic auth gate: the edge can't reach Postgres, so this only checks
// that a session cookie EXISTS and redirects obviously-signed-out visitors.
// Real validation happens server-side on every request — requireWorkspace()
// for pages, lib/guard.ts for API routes.
//
// Never redirect away from public pages here (a stale cookie must not cause
// loops); the sign-in page itself bounces already-authenticated users.
const PUBLIC_PREFIXES = [
  "/sign-in",
  "/sign-up",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
  "/invite",
];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname === "/") return NextResponse.next();
  if (pathname.startsWith("/api/")) return NextResponse.next(); // self-guarding
  if (PUBLIC_PREFIXES.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  if (!req.cookies.get("session")?.value) {
    const signIn = new URL("/sign-in", req.url);
    signIn.searchParams.set("redirect", pathname);
    return NextResponse.redirect(signIn);
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    // Skip Next.js internals and static files, unless found in search params.
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes.
    "/(api|trpc)(.*)",
  ],
};
