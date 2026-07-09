"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Archive,
  Copy,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  Star,
  StarOff,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { groupChatsByRecency } from "@/lib/chat/grouping";
import { cn } from "@/lib/utils";

interface ChatItem {
  id: string;
  title: string;
  pinned: boolean;
  favorite: boolean;
  status: string;
  lastMessageAt: string;
  projectId: string | null;
}

export function RecentChats({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const [chats, setChats] = React.useState<ChatItem[] | null>(null);
  const [renaming, setRenaming] = React.useState<ChatItem | null>(null);
  const [deleting, setDeleting] = React.useState<ChatItem | null>(null);

  const load = React.useCallback(async () => {
    try {
      const res = await fetch("/api/chats");
      if (!res.ok) return;
      const data = (await res.json()) as { items: ChatItem[] };
      setChats(data.items);
    } catch {
      // Sidebar list is best-effort; the chat page itself still works.
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load, pathname]);

  const act = async (
    chat: ChatItem,
    init: RequestInit,
    path = `/api/chat/${chat.id}`
  ) => {
    const res = await fetch(path, init);
    if (!res.ok) {
      const data = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      toast.error(data?.error ?? "That didn't work. Try again.");
      return null;
    }
    await load();
    return res;
  };

  const patch = (chat: ChatItem, data: Record<string, unknown>) =>
    act(chat, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });

  if (chats === null || chats.length === 0) {
    return (
      <p className="flex items-start gap-2 rounded-md px-2 py-2 text-xs leading-relaxed text-muted-foreground">
        <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        {chats === null ? "Loading chats…" : "No chats yet — start one above."}
      </p>
    );
  }

  const groups = groupChatsByRecency(chats);

  return (
    <>
      <div className="space-y-3">
        {groups.map((group) => (
          <div key={group.label}>
            <p className="mb-0.5 px-2 text-[11px] font-medium text-muted-foreground">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.chats.map((chat) => {
                const active = pathname === `/chat/${chat.id}`;
                return (
                  <div
                    key={chat.id}
                    className={cn(
                      "group flex items-center rounded-md transition-colors",
                      active
                        ? "bg-sidebar-accent"
                        : "hover:bg-sidebar-accent"
                    )}
                  >
                    <Link
                      href={`/chat/${chat.id}`}
                      onClick={onNavigate}
                      className={cn(
                        "min-w-0 flex-1 truncate px-2 py-1.5 text-sm",
                        active
                          ? "font-medium text-sidebar-accent-foreground"
                          : "text-sidebar-foreground/80"
                      )}
                    >
                      {chat.favorite && (
                        <Star className="mr-1 inline h-3 w-3 fill-warning text-warning" />
                      )}
                      {chat.title}
                    </Link>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          aria-label={`Actions for ${chat.title}`}
                          className="mr-1 rounded p-1 text-muted-foreground opacity-0 transition-opacity hover:bg-secondary focus:opacity-100 group-hover:opacity-100 data-[state=open]:opacity-100"
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" side="right">
                        <DropdownMenuItem onSelect={() => setRenaming(chat)}>
                          <Pencil /> Rename
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onSelect={() =>
                            void patch(chat, { pinned: !chat.pinned })
                          }
                        >
                          {chat.pinned ? <PinOff /> : <Pin />}
                          {chat.pinned ? "Unpin" : "Pin"}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onSelect={() =>
                            void patch(chat, { favorite: !chat.favorite })
                          }
                        >
                          {chat.favorite ? <StarOff /> : <Star />}
                          {chat.favorite ? "Unfavorite" : "Favorite"}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onSelect={() =>
                            void act(
                              chat,
                              { method: "POST" },
                              `/api/chat/${chat.id}/duplicate`
                            ).then((res) => {
                              if (res)
                                void res
                                  .json()
                                  .then((d: { id: string }) =>
                                    router.push(`/chat/${d.id}`)
                                  );
                            })
                          }
                        >
                          <Copy /> Duplicate
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onSelect={() =>
                            void patch(chat, { status: "archived" }).then(
                              () => toast.success("Chat archived")
                            )
                          }
                        >
                          <Archive /> Archive
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="text-destructive focus:text-destructive"
                          onSelect={() => setDeleting(chat)}
                        >
                          <Trash2 /> Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <RenameDialog
        chat={renaming}
        onClose={() => setRenaming(null)}
        onRename={async (chat, title) => {
          await patch(chat, { title });
          setRenaming(null);
        }}
      />

      <Dialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this chat?</DialogTitle>
            <DialogDescription>
              “{deleting?.title}” and its messages will be permanently deleted.
              Generated documents are kept.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={async () => {
                if (!deleting) return;
                const wasActive = pathname === `/chat/${deleting.id}`;
                await act(deleting, { method: "DELETE" });
                setDeleting(null);
                toast.success("Chat deleted");
                if (wasActive) router.push("/dashboard");
              }}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function RenameDialog({
  chat,
  onClose,
  onRename,
}: {
  chat: ChatItem | null;
  onClose: () => void;
  onRename: (chat: ChatItem, title: string) => Promise<void>;
}) {
  const [title, setTitle] = React.useState("");

  React.useEffect(() => {
    if (chat) setTitle(chat.title);
  }, [chat]);

  return (
    <Dialog open={!!chat} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Rename chat</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (chat && title.trim()) void onRename(chat, title.trim());
          }}
          className="space-y-4"
        >
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            autoFocus
            aria-label="Chat title"
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!title.trim()}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
