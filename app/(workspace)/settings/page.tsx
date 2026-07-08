import { Settings } from "lucide-react";

import { EmptyState } from "@/components/ui/empty-state";

export const metadata = {
  title: "Settings — Proposal Generator",
};

export default function SettingsPage() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Workspace preferences and organization defaults.
        </p>
      </div>
      <EmptyState
        icon={Settings}
        title="Settings are coming soon"
        description="Branding, PDF themes, and workspace preferences will live here. Manage members and roles from the organization menu in the sidebar."
      />
    </main>
  );
}
