import { CreditCard } from "lucide-react";

import { EmptyState } from "@/components/ui/empty-state";

export const metadata = {
  title: "Billing — Proposal Generator",
};

export default function BillingPage() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Billing</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your plan and payment details.
        </p>
      </div>
      <EmptyState
        icon={CreditCard}
        title="Plans are coming soon"
        description="You're on the free plan while billing is being built. Nothing to pay, nothing to configure."
      />
    </main>
  );
}
