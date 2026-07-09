import { prisma } from "@/lib/db";
import { syncClerkToDb } from "@/lib/auth";
import { TemplateGallery } from "@/components/templates/TemplateGallery";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Templates — Proposal Generator",
};

export default async function TemplatesPage() {
  await syncClerkToDb();

  // System templates only for now; org custom templates come later.
  const templates = await prisma.template.findMany({
    where: { organizationId: null },
    orderBy: { sortOrder: "asc" },
    select: {
      key: true,
      name: true,
      description: true,
      icon: true,
      category: true,
      kind: true,
      status: true,
    },
  });

  return (
    <main className="mx-auto max-w-5xl px-6 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Templates</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Start from a professionally structured document — the assistant
          collects the details in chat.
        </p>
      </div>
      <TemplateGallery templates={templates} />
    </main>
  );
}
