"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  CreditCard,
  FileText,
  FolderOpen,
  LayoutDashboard,
  MessageSquare,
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
  CommandSeparator,
} from "@/components/ui/command";
import { PIPELINE_DOC_TYPES } from "@/lib/templates/registry";

interface SearchResults {
  projects: { id: string; businessName: string; clientName: string }[];
  chats: { id: string; title: string }[];
  messages: { id: string; chatId: string; snippet: string }[];
  documents: { id: string; title: string; docType: string; projectId: string }[];
  templates: { key: string; name: string; status: string }[];
}

const EMPTY: SearchResults = {
  projects: [],
  chats: [],
  messages: [],
  documents: [],
  templates: [],
};

/*
  Spotlight-style palette: static navigation plus live workspace search
  (projects, chats, messages, documents, templates) once two characters are
  typed. Filtering is server-side, so cmdk's own filter is disabled.
*/
export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<SearchResults>(EMPTY);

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

  React.useEffect(() => {
    if (!open) {
      setQuery("");
      setResults(EMPTY);
    }
  }, [open]);

  // Debounced live search.
  React.useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults(EMPTY);
      return;
    }
    const timer = setTimeout(() => {
      void fetch(`/api/search?q=${encodeURIComponent(q)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data: SearchResults | null) => {
          if (data) setResults(data);
        });
    }, 200);
    return () => clearTimeout(timer);
  }, [query]);

  const go = (href: string) => {
    onOpenChange(false);
    router.push(href);
  };

  const searching = query.trim().length >= 2;
  const anyResults =
    results.projects.length +
      results.chats.length +
      results.messages.length +
      results.documents.length +
      results.templates.length >
    0;

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput
        placeholder="Search projects, chats, documents…"
        value={query}
        onValueChange={setQuery}
      />
      <CommandList>
        {searching && !anyResults && (
          <CommandEmpty>No results for “{query.trim()}”.</CommandEmpty>
        )}

        {results.projects.length > 0 && (
          <CommandGroup heading="Projects">
            {results.projects.map((p) => (
              <CommandItem key={p.id} value={`project-${p.id} ${query}`} onSelect={() => go(`/project/${p.id}`)}>
                <FolderOpen />
                {p.clientName} — {p.businessName}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {results.chats.length > 0 && (
          <CommandGroup heading="Chats">
            {results.chats.map((c) => (
              <CommandItem key={c.id} value={`chat-${c.id} ${query}`} onSelect={() => go(`/chat/${c.id}`)}>
                <MessageSquare />
                {c.title}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {results.messages.length > 0 && (
          <CommandGroup heading="Messages">
            {results.messages.map((m) => (
              <CommandItem key={m.id} value={`message-${m.id} ${query}`} onSelect={() => go(`/chat/${m.chatId}`)}>
                <MessageSquare />
                <span className="truncate">{m.snippet}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {results.documents.length > 0 && (
          <CommandGroup heading="Documents">
            {results.documents.map((d) => (
              <CommandItem
                key={d.id}
                value={`document-${d.id} ${query}`}
                onSelect={() =>
                  go(
                    PIPELINE_DOC_TYPES.has(d.docType)
                      ? `/project/${d.projectId}`
                      : `/document/${d.id}`
                  )
                }
              >
                <FileText />
                {d.title}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {results.templates.length > 0 && (
          <CommandGroup heading="Templates">
            {results.templates.map((t) => (
              <CommandItem key={t.key} value={`template-${t.key} ${query}`} onSelect={() => go("/templates")}>
                <Shapes />
                {t.name}
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        {searching && anyResults && <CommandSeparator />}

        <CommandGroup heading="Actions">
          <CommandItem
            value="action-new-chat"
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
          <CommandItem value="action-new-proposal" onSelect={() => go("/new")}>
            <Plus />
            New proposal (form)
          </CommandItem>
        </CommandGroup>
        <CommandGroup heading="Navigate">
          <CommandItem value="nav-dashboard" onSelect={() => go("/dashboard")}>
            <LayoutDashboard />
            Dashboard
          </CommandItem>
          <CommandItem value="nav-templates" onSelect={() => go("/templates")}>
            <Shapes />
            Templates
          </CommandItem>
          <CommandItem value="nav-usage" onSelect={() => go("/usage")}>
            <BarChart3 />
            Usage
          </CommandItem>
          <CommandItem value="nav-billing" onSelect={() => go("/billing")}>
            <CreditCard />
            Billing
          </CommandItem>
          <CommandItem value="nav-settings" onSelect={() => go("/settings")}>
            <Settings />
            Settings
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
