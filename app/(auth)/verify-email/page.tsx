import Link from "next/link";
import { CircleAlert, MailCheck } from "lucide-react";

export const metadata = {
  title: "Verify your email — Proposal Generator",
};

export default function VerifyEmailPage({
  searchParams,
}: {
  searchParams: { error?: string };
}) {
  if (searchParams.error) {
    return (
      <div className="space-y-3 text-center">
        <CircleAlert className="mx-auto h-8 w-8 text-destructive" />
        <h1 className="text-lg font-semibold tracking-tight">
          Link invalid or expired
        </h1>
        <p className="text-sm text-muted-foreground">
          Verification links work once and expire after 24 hours. Sign in with
          your password to receive a fresh one automatically.
        </p>
        <Link
          href="/sign-in"
          className="inline-block text-sm font-medium text-primary hover:underline"
        >
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3 text-center">
      <MailCheck className="mx-auto h-8 w-8 text-success" />
      <h1 className="text-lg font-semibold tracking-tight">Check your inbox</h1>
      <p className="text-sm text-muted-foreground">
        Click the verification link we emailed you to activate your account.
      </p>
    </div>
  );
}
