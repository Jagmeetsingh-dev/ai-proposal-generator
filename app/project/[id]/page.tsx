import { notFound } from "next/navigation";

import { getProject } from "@/lib/project";
import { ProjectWorkspace } from "@/components/results/ProjectWorkspace";
import { AppHeader } from "@/components/AppHeader";
import { syncClerkToDb } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function ProjectPage({
  params,
}: {
  params: { id: string };
}) {
  await syncClerkToDb();

  const project = await getProject(params.id);
  if (!project) notFound();

  return (
    <>
      <AppHeader />
      <ProjectWorkspace project={project} />
    </>
  );
}
