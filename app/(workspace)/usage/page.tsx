import { BarChart3 } from "lucide-react";

import { EmptyState } from "@/components/ui/empty-state";

export const metadata = {
  title: "Usage — Proposal Generator",
};

export default function UsagePage() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Usage</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          How your organization is using the workspace.
        </p>
      </div>
      <EmptyState
        icon={BarChart3}
        title="Usage insights are coming soon"
        description="Documents generated, AI actions, exports, and monthly trends will be tracked here."
      />
    </main>
  );
}
