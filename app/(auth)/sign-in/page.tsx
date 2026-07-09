import { redirect } from "next/navigation";

import { env } from "@/lib/env";
import { getSessionContext } from "@/lib/auth";
import { safeRedirect } from "@/lib/auth/http";
import { SignInForm } from "@/components/auth/SignInForm";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Sign in — Proposal Generator",
};

const ERROR_MESSAGES: Record<string, string> = {
  oauth: "Google sign-in didn't complete. Try again.",
  oauth_unconfigured: "Google sign-in isn't configured yet — use email instead.",
  magic_invalid: "That sign-in link is invalid or has expired. Request a new one.",
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: { redirect?: string; error?: string };
}) {
  // Already validly signed in → straight to the app.
  const ctx = await getSessionContext();
  if (ctx) redirect(safeRedirect(searchParams.redirect) ?? "/dashboard");

  return (
    <SignInForm
      googleEnabled={Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET)}
      redirect={safeRedirect(searchParams.redirect) ?? undefined}
      initialError={
        searchParams.error
          ? (ERROR_MESSAGES[searchParams.error] ?? "Something went wrong. Try again.")
          : undefined
      }
    />
  );
}
