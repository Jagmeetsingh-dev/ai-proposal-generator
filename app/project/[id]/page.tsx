import { notFound } from "next/navigation";

import { getProject } from "@/lib/project";
import { ProjectWorkspace } from "@/components/results/ProjectWorkspace";

export const dynamic = "force-dynamic";

export default async function ProjectPage({
  params,
}: {
  params: { id: string };
}) {
  const project = await getProject(params.id);
  if (!project) notFound();

  return <ProjectWorkspace project={project} />;
}
