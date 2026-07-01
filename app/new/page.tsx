import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { BriefForm } from "@/components/BriefForm";
import { AppHeader } from "@/components/AppHeader";
import { syncClerkToDb } from "@/lib/auth";

export const metadata = {
  title: "New proposal — Proposal Generator",
};

export default async function NewProposalPage() {
  await syncClerkToDb();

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

      <BriefForm />
      </main>
    </>
  );
}
