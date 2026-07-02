import Link from "next/link";
import { OrganizationSwitcher, UserButton } from "@clerk/nextjs";

// Slim top bar for authenticated app pages: org tenant switcher + user menu.
export function AppHeader() {
  return (
    <div className="flex items-center justify-between border-b px-6 py-2.5">
      <Link href="/dashboard" className="text-sm font-semibold tracking-tight">
        Proposal Generator
      </Link>
      <div className="flex items-center gap-3">
        <OrganizationSwitcher
          hidePersonal
          afterCreateOrganizationUrl="/dashboard"
          afterSelectOrganizationUrl="/dashboard"
        />
        <UserButton afterSignOutUrl="/" />
      </div>
    </div>
  );
}
