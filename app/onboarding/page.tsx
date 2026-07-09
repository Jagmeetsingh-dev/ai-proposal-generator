import { redirect } from "next/navigation";
import { FileText } from "lucide-react";

import { prisma } from "@/lib/db";
import { getSessionContext } from "@/lib/auth";
import { CreateOrgForm } from "@/components/auth/CreateOrgForm";
import { PendingInvitations } from "@/components/auth/PendingInvitations";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Set up your workspace — Proposal Generator",
};

// Signed-in users without an organization land here: create one, or accept
// a pending invitation sent to their email.
export default async function OnboardingPage() {
  const ctx = await getSessionContext();
  if (!ctx) redirect("/sign-in");
  if (ctx.orgId) redirect("/dashboard");

  const invitations = ctx.email
    ? await prisma.invitation.findMany({
        where: {
          email: ctx.email.toLowerCase(),
          acceptedAt: null,
          expiresAt: { gt: new Date() },
        },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          role: true,
          organization: { select: { name: true } },
        },
      })
    : [];

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="mb-8 flex items-center gap-2 text-sm font-semibold tracking-tight">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <FileText className="h-4 w-4" />
        </span>
        Proposal Generator
      </div>
      <div className="w-full max-w-sm space-y-6 rounded-2xl border bg-card p-8 shadow-soft">
        <div className="space-y-1 text-center">
          <h1 className="text-lg font-semibold tracking-tight">
            Set up your workspace
          </h1>
          <p className="text-sm text-muted-foreground">
            Projects, chats, and documents live inside an organization.
          </p>
        </div>

        {invitations.length > 0 && (
          <PendingInvitations
            invitations={invitations.map((inv) => ({
              id: inv.id,
              role: inv.role,
              orgName: inv.organization.name ?? "Untitled organization",
            }))}
          />
        )}

        <CreateOrgForm
          heading={invitations.length > 0 ? "…or create your own" : undefined}
        />
      </div>
    </main>
  );
}
