import { cookies } from "next/headers";

import { WorkspaceShell } from "@/components/shell/WorkspaceShell";

/*
  Shared shell for every authenticated page. The sidebar collapse state is
  mirrored in a cookie so SSR renders the correct width with no flash.
*/
export default function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const defaultCollapsed =
    cookies().get("sidebar-collapsed")?.value === "1";

  return (
    <WorkspaceShell defaultCollapsed={defaultCollapsed}>
      {children}
    </WorkspaceShell>
  );
}
