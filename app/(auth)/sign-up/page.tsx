import { redirect } from "next/navigation";

import { env } from "@/lib/env";
import { getSessionContext } from "@/lib/auth";
import { safeRedirect } from "@/lib/auth/http";
import { SignUpForm } from "@/components/auth/SignUpForm";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Create account — Proposal Generator",
};

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: { redirect?: string; email?: string };
}) {
  const ctx = await getSessionContext();
  if (ctx) redirect(safeRedirect(searchParams.redirect) ?? "/dashboard");

  return (
    <SignUpForm
      googleEnabled={Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET)}
      redirect={safeRedirect(searchParams.redirect) ?? undefined}
      initialEmail={searchParams.email}
    />
  );
}
