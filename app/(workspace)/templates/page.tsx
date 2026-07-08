import { Shapes } from "lucide-react";

import { EmptyState } from "@/components/ui/empty-state";

export const metadata = {
  title: "Templates — Proposal Generator",
};

export default function TemplatesPage() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Templates</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Start from a professionally structured document.
        </p>
      </div>
      <EmptyState
        icon={Shapes}
        title="The template gallery is on its way"
        description="Proposals, contracts, NDAs, quotations, and more — browse, preview, and start a document from any of them."
      />
    </main>
  );
}
