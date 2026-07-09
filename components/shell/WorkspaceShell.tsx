"use client";

import * as React from "react";
import Link from "next/link";
import { Menu } from "lucide-react";

import { Sidebar } from "@/components/shell/Sidebar";
import { CommandPalette } from "@/components/shell/CommandPalette";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { TooltipProvider } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { OrgSummary } from "@/components/shell/OrgSwitcher";

const COLLAPSE_COOKIE = "sidebar-collapsed";

export interface WorkspaceIdentity {
  email: string | null;
  name: string | null;
  orgs: OrgSummary[];
  activeOrgId: string;
}

export function WorkspaceShell({
  defaultCollapsed,
  identity,
  children,
}: {
  defaultCollapsed: boolean;
  identity: WorkspaceIdentity;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = React.useState(defaultCollapsed);
  const [paletteOpen, setPaletteOpen] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const toggleCollapsed = React.useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      document.cookie = `${COLLAPSE_COOKIE}=${next ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
      return next;
    });
  }, []);

  const openPalette = React.useCallback(() => setPaletteOpen(true), []);

  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex min-h-screen">
        {/* Desktop sidebar rail */}
        <aside
          className={cn(
            "sticky top-0 hidden h-screen shrink-0 border-r bg-sidebar text-sidebar-foreground transition-[width] duration-300 ease-in-out md:block",
            collapsed ? "w-[68px]" : "w-64"
          )}
        >
          <Sidebar
            collapsed={collapsed}
            onToggleCollapsed={toggleCollapsed}
            onOpenSearch={openPalette}
            identity={identity}
          />
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobile top bar — sidebar becomes a drawer */}
          <div className="flex items-center gap-2 border-b bg-sidebar px-4 py-2.5 md:hidden">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Open menu">
                  <Menu />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-72 bg-sidebar p-0">
                <Sidebar
                  collapsed={false}
                  onOpenSearch={() => {
                    setMobileOpen(false);
                    openPalette();
                  }}
                  onNavigate={() => setMobileOpen(false)}
                  identity={identity}
                />
              </SheetContent>
            </Sheet>
            <Link
              href="/dashboard"
              className="text-sm font-semibold tracking-tight"
            >
              Proposal Generator
            </Link>
          </div>

          <main className="min-w-0 flex-1">{children}</main>
        </div>

        <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
      </div>
    </TooltipProvider>
  );
}
