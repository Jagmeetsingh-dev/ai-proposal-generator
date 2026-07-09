import { notFound } from "next/navigation";
import { auth } from "@clerk/nextjs/server";

import { getProject } from "@/lib/project";
import { prisma } from "@/lib/db";
import { DOC_TYPES, type DocType } from "@/lib/constants";
import { ProjectWorkspace } from "@/components/results/ProjectWorkspace";
import { syncClerkToDb } from "@/lib/auth";
import { roleCan } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export default async function ProjectPage({
  params,
}: {
  params: { id: string };
}) {
  await syncClerkToDb();

  const project = await getProject(params.id);
  if (!project) notFound();

  const { orgRole } = await auth();
  const canEdit = roleCan(orgRole, "project:edit");

  // Document row ids power version history + AI-action snapshots. Legacy
  // projects gain rows on first save (dual-read write-through).
  const rows = await prisma.document.findMany({
    where: { projectId: project.id, docType: { in: [...DOC_TYPES] } },
    orderBy: { updatedAt: "asc" },
    select: { id: true, docType: true },
  });
  const docIds: Partial<Record<DocType, string>> = {};
  for (const row of rows) docIds[row.docType as DocType] = row.id;

  return (
    <ProjectWorkspace project={project} canEdit={canEdit} docIds={docIds} />
  );
}
