import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

// Public pages: the marketing landing page + Clerk's sign-in / sign-up flows.
const isPublicRoute = createRouteMatcher(["/", "/sign-in(.*)", "/sign-up(.*)"]);

// API routes enforce auth in-handler (lib/guard) so they can return proper
// 401 / 404 JSON instead of an HTML redirect. clerkMiddleware still runs on
// them (they're in the matcher), so the session is available to auth().
const isApiRoute = createRouteMatcher(["/api/(.*)"]);

export default clerkMiddleware(async (auth, req) => {
  if (isApiRoute(req)) return;
  if (!isPublicRoute(req)) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    // Skip Next.js internals and static files, unless found in search params.
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes.
    "/(api|trpc)(.*)",
  ],
};
