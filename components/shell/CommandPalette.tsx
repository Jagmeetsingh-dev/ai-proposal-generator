"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  CreditCard,
  LayoutDashboard,
  MessageSquarePlus,
  Plus,
  Settings,
  Shapes,
} from "lucide-react";

import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

/*
  Spotlight-style palette. Phase 2 scope: navigation + primary actions.
  Global search across projects/chats/documents lands in Phase 8 behind
  the same surface.
*/
export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [open, onOpenChange]);

  const go = (href: string) => {
    onOpenChange(false);
    router.push(href);
  };

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Search or jump to…" />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>
        <CommandGroup heading="Actions">
          <CommandItem
            onSelect={() => {
              onOpenChange(false);
              void fetch("/api/chats", { method: "POST" })
                .then((res) => (res.ok ? res.json() : null))
                .then((data: { id: string } | null) => {
                  if (data) router.push(`/chat/${data.id}`);
                });
            }}
          >
            <MessageSquarePlus />
            New chat
          </CommandItem>
          <CommandItem onSelect={() => go("/new")}>
            <Plus />
            New proposal (form)
          </CommandItem>
        </CommandGroup>
        <CommandGroup heading="Navigate">
          <CommandItem onSelect={() => go("/dashboard")}>
            <LayoutDashboard />
            Dashboard
          </CommandItem>
          <CommandItem onSelect={() => go("/templates")}>
            <Shapes />
            Templates
          </CommandItem>
          <CommandItem onSelect={() => go("/usage")}>
            <BarChart3 />
            Usage
          </CommandItem>
          <CommandItem onSelect={() => go("/billing")}>
            <CreditCard />
            Billing
          </CommandItem>
          <CommandItem onSelect={() => go("/settings")}>
            <Settings />
            Settings
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
