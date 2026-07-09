import { DashboardList } from "@/components/DashboardList";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Dashboard — Proposal Generator",
};

export default async function DashboardPage() {

  return (
    <>
      <main className="mx-auto max-w-5xl px-6 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-semibold tracking-tight">Proposals</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Every proposal in this organization.
          </p>
        </div>
        <DashboardList />
      </main>
    </>
  );
}
