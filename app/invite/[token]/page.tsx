import Link from "next/link";
import { CircleAlert, FileText, Mail } from "lucide-react";

import { prisma } from "@/lib/db";
import { getSessionContext } from "@/lib/auth";
import { hashToken } from "@/lib/auth/crypto";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AcceptInviteButton } from "@/components/auth/AcceptInviteButton";
import { SignOutButton } from "@/components/auth/SignOutButton";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Invitation — Proposal Generator",
};

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="mb-8 flex items-center gap-2 text-sm font-semibold tracking-tight">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <FileText className="h-4 w-4" />
        </span>
        Proposal Generator
      </div>
      <div className="w-full max-w-sm space-y-5 rounded-2xl border bg-card p-8 text-center shadow-soft">
        {children}
      </div>
    </main>
  );
}

export default async function InvitePage({
  params,
}: {
  params: { token: string };
}) {
  const invitation = await prisma.invitation.findUnique({
    where: { tokenHash: hashToken(params.token) },
    select: {
      email: true,
      role: true,
      expiresAt: true,
      acceptedAt: true,
      organization: { select: { name: true } },
    },
  });

  if (
    !invitation ||
    invitation.acceptedAt ||
    invitation.expiresAt <= new Date()
  ) {
    return (
      <Shell>
        <CircleAlert className="mx-auto h-8 w-8 text-destructive" />
        <h1 className="text-lg font-semibold tracking-tight">
          Invitation invalid
        </h1>
        <p className="text-sm text-muted-foreground">
          This invitation has expired or was already used. Ask a workspace
          admin to send a new one.
        </p>
        <Button asChild variant="outline">
          <Link href="/sign-in">Go to sign in</Link>
        </Button>
      </Shell>
    );
  }

  const orgName = invitation.organization.name ?? "Untitled organization";
  const roleLabel = invitation.role.replace(/^org:/, "");
  const ctx = await getSessionContext();
  const inviteUrl = `/invite/${params.token}`;

  return (
    <Shell>
      <Mail className="mx-auto h-8 w-8 text-primary" />
      <div>
        <h1 className="text-lg font-semibold tracking-tight">
          Join {orgName}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          <strong>{invitation.email}</strong> was invited as{" "}
          <Badge variant="outline" className="align-middle capitalize">
            {roleLabel}
          </Badge>
        </p>
      </div>

      {!ctx ? (
        <div className="space-y-2">
          <Button asChild className="w-full">
            <Link
              href={`/sign-up?redirect=${encodeURIComponent(inviteUrl)}&email=${encodeURIComponent(invitation.email)}`}
            >
              Create account &amp; join
            </Link>
          </Button>
          <Button asChild variant="outline" className="w-full">
            <Link href={`/sign-in?redirect=${encodeURIComponent(inviteUrl)}`}>
              I already have an account
            </Link>
          </Button>
        </div>
      ) : ctx.email?.toLowerCase() === invitation.email.toLowerCase() ? (
        <AcceptInviteButton token={params.token} orgName={orgName} />
      ) : (
        <div className="space-y-3">
          <p className="rounded-lg border border-warning/40 bg-warning/5 px-3 py-2 text-sm text-foreground/80">
            You&apos;re signed in as <strong>{ctx.email}</strong>, but this
            invitation was sent to <strong>{invitation.email}</strong>. Sign
            out and continue with the invited email.
          </p>
          <SignOutButton redirectTo={inviteUrl} />
        </div>
      )}
    </Shell>
  );
}
