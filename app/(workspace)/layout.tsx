import { cookies } from "next/headers";

import { requireWorkspace } from "@/lib/auth";
import { listUserOrganizations } from "@/lib/orgs";
import { WorkspaceShell } from "@/components/shell/WorkspaceShell";

/*
  Shared shell for every authenticated page. requireWorkspace() gives every
  workspace route real (database-validated) auth: signed-out visitors go to
  /sign-in, org-less users to /onboarding. The sidebar collapse state is
  mirrored in a cookie so SSR renders the correct width with no flash.
*/
export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await requireWorkspace();
  const orgs = await listUserOrganizations(ctx.userId);

  const defaultCollapsed =
    cookies().get("sidebar-collapsed")?.value === "1";

  return (
    <WorkspaceShell
      defaultCollapsed={defaultCollapsed}
      identity={{
        email: ctx.email,
        name: ctx.name,
        orgs,
        activeOrgId: ctx.orgId,
      }}
    >
      {children}
    </WorkspaceShell>
  );
}
