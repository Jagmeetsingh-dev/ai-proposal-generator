"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Mail } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface PendingInvitation {
  id: string;
  role: string;
  orgName: string;
}

export function PendingInvitations({
  invitations,
}: {
  invitations: PendingInvitation[];
}) {
  const router = useRouter();
  const [accepting, setAccepting] = React.useState<string | null>(null);

  const accept = async (invitationId: string) => {
    setAccepting(invitationId);
    try {
      const res = await fetch("/api/orgs/invitations/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invitationId }),
      });
      const data = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        toast.error(data?.error ?? "Couldn't accept the invitation.");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } finally {
      setAccepting(null);
    }
  };

  return (
    <div className="space-y-2">
      <p className="text-center text-xs font-medium uppercase tracking-wider text-muted-foreground">
        You&apos;ve been invited
      </p>
      {invitations.map((invitation) => (
        <div
          key={invitation.id}
          className="flex items-center gap-3 rounded-xl border bg-secondary/40 p-3"
        >
          <Mail className="h-4 w-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{invitation.orgName}</p>
            <Badge variant="outline" className="mt-0.5 text-[10px] capitalize">
              {invitation.role.replace(/^org:/, "")}
            </Badge>
          </div>
          <Button
            size="sm"
            onClick={() => void accept(invitation.id)}
            disabled={accepting !== null}
          >
            {accepting === invitation.id && <Loader2 className="animate-spin" />}
            Join
          </Button>
        </div>
      ))}
    </div>
  );
}
