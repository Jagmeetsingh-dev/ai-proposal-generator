import { notFound } from "next/navigation";
import { auth } from "@clerk/nextjs/server";

import { getProject } from "@/lib/project";
import { ProjectWorkspace } from "@/components/results/ProjectWorkspace";
import { AppHeader } from "@/components/AppHeader";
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

  return (
    <>
      <AppHeader />
      <ProjectWorkspace project={project} canEdit={canEdit} />
    </>
  );
}
