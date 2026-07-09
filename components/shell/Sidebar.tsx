"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  CreditCard,
  FilePlus2,
  FileText,
  LayoutDashboard,
  Loader2,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  Shapes,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { RecentChats } from "@/components/shell/RecentChats";
import { OrgSwitcher } from "@/components/shell/OrgSwitcher";
import { UserMenu } from "@/components/shell/UserMenu";
import type { WorkspaceIdentity } from "@/components/shell/WorkspaceShell";
import { cn } from "@/lib/utils";

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapsed?: () => void;
  onOpenSearch: () => void;
  /* Called after any nav link is clicked (mobile drawer closes itself) */
  onNavigate?: () => void;
  identity: WorkspaceIdentity;
}

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

const WORKSPACE_NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/templates", label: "Templates", icon: Shapes },
  { href: "/new", label: "New proposal (form)", icon: FilePlus2 },
];

const ORG_NAV: NavItem[] = [
  { href: "/usage", label: "Usage", icon: BarChart3 },
  { href: "/billing", label: "Billing", icon: CreditCard },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar({
  collapsed,
  onToggleCollapsed,
  onOpenSearch,
  onNavigate,
  identity,
}: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [creating, setCreating] = React.useState(false);

  const newChat = async () => {
    if (creating) return;
    setCreating(true);
    try {
      const res = await fetch("/api/chats", { method: "POST" });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        toast.error(data?.error ?? "Couldn't start a chat.");
        return;
      }
      const { id } = (await res.json()) as { id: string };
      onNavigate?.();
      router.push(`/chat/${id}`);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="flex h-full flex-col">
      {/* Wordmark + collapse toggle */}
      <div
        className={cn(
          "flex items-center px-3 py-3",
          collapsed ? "justify-center" : "justify-between"
        )}
      >
        {!collapsed && (
          <Link
            href="/dashboard"
            onClick={onNavigate}
            className="flex items-center gap-2 pl-1 text-sm font-semibold tracking-tight"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <FileText className="h-4 w-4" />
            </span>
            Proposal Generator
          </Link>
        )}
        {onToggleCollapsed && (
          <Button
            variant="ghost"
            size="icon"
            onClick={onToggleCollapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="h-8 w-8 text-sidebar-foreground hover:bg-sidebar-accent"
          >
            {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
          </Button>
        )}
      </div>

      {/* Primary action + search */}
      <div className={cn("space-y-1.5 pb-2", collapsed ? "px-2.5" : "px-3")}>
        <MaybeTooltip label="New chat" show={collapsed}>
          <Button
            size={collapsed ? "icon" : "default"}
            className={cn(
              "w-full justify-start gap-2",
              collapsed && "justify-center px-0"
            )}
            onClick={() => void newChat()}
            disabled={creating}
          >
            {creating ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
            ) : (
              <Plus className="h-4 w-4 shrink-0" />
            )}
            {!collapsed && "New chat"}
          </Button>
        </MaybeTooltip>
        <button
          type="button"
          onClick={onOpenSearch}
          className={cn(
            "flex w-full items-center gap-2 rounded-md border bg-card px-2.5 py-1.5 text-sm text-muted-foreground shadow-soft transition-colors hover:bg-accent hover:text-accent-foreground",
            collapsed && "justify-center border-0 bg-transparent shadow-none"
          )}
          aria-label="Search"
        >
          <Search className="h-4 w-4 shrink-0" />
          {!collapsed && (
            <>
              <span className="flex-1 text-left">Search…</span>
              <kbd className="rounded border bg-secondary px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                Ctrl K
              </kbd>
            </>
          )}
        </button>
      </div>

      {/* Nav */}
      <nav className={cn("flex-1 overflow-y-auto py-2", collapsed ? "px-2.5" : "px-3")}>
        <SidebarSection label="Workspace" collapsed={collapsed}>
          {WORKSPACE_NAV.map((item) => (
            <SidebarLink
              key={item.href}
              item={item}
              active={pathname.startsWith(item.href)}
              collapsed={collapsed}
              onNavigate={onNavigate}
            />
          ))}
        </SidebarSection>

        {!collapsed && (
          <SidebarSection label="Recent" collapsed={collapsed}>
            <RecentChats onNavigate={onNavigate} />
          </SidebarSection>
        )}

        <SidebarSection label="Organization" collapsed={collapsed}>
          {ORG_NAV.map((item) => (
            <SidebarLink
              key={item.href}
              item={item}
              active={pathname.startsWith(item.href)}
              collapsed={collapsed}
              onNavigate={onNavigate}
            />
          ))}
        </SidebarSection>
      </nav>

      {/* Identity footer */}
      <div className={cn("py-3", collapsed ? "px-2.5" : "px-3")}>
        <Separator className="mb-3 bg-sidebar-accent" />
        <div
          className={cn(
            "flex items-center gap-2",
            collapsed ? "flex-col" : "justify-between"
          )}
        >
          {!collapsed && (
            <OrgSwitcher
              orgs={identity.orgs}
              activeOrgId={identity.activeOrgId}
            />
          )}
          <UserMenu email={identity.email} name={identity.name} />
        </div>
      </div>
    </div>
  );
}

function SidebarSection({
  label,
  collapsed,
  children,
}: {
  label: string;
  collapsed: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-4">
      {!collapsed && (
        <p className="mb-1 px-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
      )}
      <div className="space-y-0.5">{children}</div>
    </div>
  );
}

function SidebarLink({
  item,
  active,
  collapsed,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  return (
    <MaybeTooltip label={item.label} show={collapsed}>
      <Link
        href={item.href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm transition-colors",
          collapsed && "justify-center px-0 py-2",
          active
            ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
            : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        )}
      >
        <item.icon className="h-4 w-4 shrink-0" />
        {!collapsed && item.label}
      </Link>
    </MaybeTooltip>
  );
}

/* Collapsed sidebar items lose their labels — surface them as tooltips */
function MaybeTooltip({
  label,
  show,
  children,
}: {
  label: string;
  show: boolean;
  children: React.ReactNode;
}) {
  if (!show) return <>{children}</>;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}
