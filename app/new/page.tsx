import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { auth } from "@clerk/nextjs/server";

import { BriefForm } from "@/components/BriefForm";
import { AppHeader } from "@/components/AppHeader";
import { syncClerkToDb } from "@/lib/auth";
import { roleCan } from "@/lib/permissions";

export const metadata = {
  title: "New proposal — Proposal Generator",
};

export default async function NewProposalPage() {
  await syncClerkToDb();
  const { orgRole } = await auth();
  const canCreate = roleCan(orgRole, "project:create");

  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-3xl px-6 pb-24">
      <header className="flex items-center justify-between border-b py-5">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
        <span className="text-sm font-semibold tracking-tight">
          New proposal
        </span>
      </header>

      <div className="py-8">
        <h1 className="text-2xl font-semibold tracking-tight">
          Describe the engagement
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          A short brief is enough. We&apos;ll turn it into four consistent,
          editable documents.
        </p>
      </div>

        {canCreate ? (
          <BriefForm />
        ) : (
          <p className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">
            You have read-only access in this organization, so you can&apos;t
            create new proposals. Ask an admin to change your role.
          </p>
        )}
      </main>
    </>
  );
}
