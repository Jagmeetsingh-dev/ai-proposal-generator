"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { icons, FileText, Loader2, Search, Star } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { SINGLE_TEMPLATES } from "@/lib/templates/registry";
import { cn } from "@/lib/utils";

export interface GalleryTemplate {
  key: string;
  name: string;
  description: string;
  icon: string;
  category: string;
  kind: string;
  status: string;
}

const FAVORITES_KEY = "template-favorites";

const PIPELINE_OUTLINE = [
  "Proposal",
  "Scope of Work",
  "Contract",
  "Invoice",
];

export function TemplateGallery({
  templates,
}: {
  templates: GalleryTemplate[];
}) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [category, setCategory] = React.useState<string>("All");
  const [favorites, setFavorites] = React.useState<Set<string>>(new Set());
  const [preview, setPreview] = React.useState<GalleryTemplate | null>(null);
  const [startingKey, setStartingKey] = React.useState<string | null>(null);

  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(FAVORITES_KEY);
      if (raw) setFavorites(new Set(JSON.parse(raw) as string[]));
    } catch {
      // Favorites are cosmetic; ignore storage failures.
    }
  }, []);

  const toggleFavorite = (key: string) => {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      try {
        localStorage.setItem(FAVORITES_KEY, JSON.stringify(Array.from(next)));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const useTemplate = async (template: GalleryTemplate) => {
    if (startingKey) return;
    setStartingKey(template.key);
    try {
      const res = await fetch("/api/chats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: template.name }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        toast.error(data?.error ?? "Couldn't start from this template.");
        return;
      }
      const { id } = (await res.json()) as { id: string };
      const prompt = promptFor(template);
      router.push(`/chat/${id}?prompt=${encodeURIComponent(prompt)}`);
    } finally {
      setStartingKey(null);
    }
  };

  const categories = [
    "All",
    "Favorites",
    ...Array.from(new Set(templates.map((t) => t.category))),
  ];

  const q = query.trim().toLowerCase();
  const visible = templates.filter((t) => {
    if (category === "Favorites" && !favorites.has(t.key)) return false;
    if (category !== "All" && category !== "Favorites" && t.category !== category)
      return false;
    if (!q) return true;
    return (
      t.name.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      <div className="relative max-w-sm">
        <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search templates…"
          className="pl-8"
          aria-label="Search templates"
        />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCategory(c)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
              category === c
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-card text-muted-foreground hover:bg-accent hover:text-accent-foreground"
            )}
          >
            {c}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No templates match"
          description="Try a different search or category."
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((template) => (
            <TemplateCard
              key={template.key}
              template={template}
              favorite={favorites.has(template.key)}
              starting={startingKey === template.key}
              onFavorite={() => toggleFavorite(template.key)}
              onPreview={() => setPreview(template)}
              onUse={() => void useTemplate(template)}
            />
          ))}
        </div>
      )}

      <Dialog open={!!preview} onOpenChange={(open) => !open && setPreview(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{preview?.name}</DialogTitle>
            <DialogDescription>{preview?.description}</DialogDescription>
          </DialogHeader>
          {preview && (
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                {preview.kind === "pipeline"
                  ? "Documents in this suite"
                  : "Typical structure"}
              </p>
              <ol className="space-y-1.5">
                {(preview.kind === "pipeline"
                  ? PIPELINE_OUTLINE
                  : SINGLE_TEMPLATES[preview.key]?.outline ?? []
                ).map((item) => (
                  <li
                    key={item}
                    className="flex items-center gap-2 text-sm text-foreground/90"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-primary/60" />
                    {item}
                  </li>
                ))}
              </ol>
            </div>
          )}
          <DialogFooter>
            {preview?.status === "active" ? (
              <Button
                onClick={() => {
                  if (preview) void useTemplate(preview);
                }}
              >
                Use template
              </Button>
            ) : (
              <Badge variant="outline">Coming soon</Badge>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function promptFor(template: GalleryTemplate): string {
  return template.kind === "pipeline"
    ? "I need the full proposal package (proposal, scope of work, contract, and invoice) for a client project."
    : `I'd like to create a ${template.name}.`;
}

function TemplateCard({
  template,
  favorite,
  starting,
  onFavorite,
  onPreview,
  onUse,
}: {
  template: GalleryTemplate;
  favorite: boolean;
  starting: boolean;
  onFavorite: () => void;
  onPreview: () => void;
  onUse: () => void;
}) {
  const Icon =
    (icons as Record<string, typeof FileText>)[template.icon] ?? FileText;
  const comingSoon = template.status !== "active";

  return (
    <div
      className={cn(
        "group flex flex-col rounded-xl border bg-card p-4 shadow-soft transition-shadow hover:shadow-raised",
        comingSoon && "opacity-75"
      )}
    >
      <div className="mb-3 flex items-start justify-between">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
          <Icon className="h-[18px] w-[18px] text-primary" />
        </span>
        <button
          type="button"
          onClick={onFavorite}
          aria-label={favorite ? "Unfavorite" : "Favorite"}
          className="rounded p-1 text-muted-foreground transition-colors hover:text-warning"
        >
          <Star
            className={cn("h-4 w-4", favorite && "fill-warning text-warning")}
          />
        </button>
      </div>

      <p className="text-sm font-medium">{template.name}</p>
      <p className="mt-1 flex-1 text-xs leading-relaxed text-muted-foreground">
        {template.description}
      </p>

      <div className="mt-3 flex items-center justify-between">
        <Badge variant="outline" className="text-[10px]">
          {template.category}
        </Badge>
        <div className="flex items-center gap-1.5">
          <Button variant="ghost" size="sm" onClick={onPreview}>
            Preview
          </Button>
          {comingSoon ? (
            <Badge variant="outline">Soon</Badge>
          ) : (
            <Button size="sm" onClick={onUse} disabled={starting}>
              {starting && <Loader2 className="animate-spin" />}
              Use
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
