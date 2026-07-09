"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

export function AcceptInviteButton({
  token,
  orgName,
}: {
  token: string;
  orgName: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);

  const accept = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/orgs/invitations/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        toast.error(data?.error ?? "Couldn't accept the invitation.");
        return;
      }
      toast.success(`Welcome to ${orgName}`);
      router.push("/dashboard");
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button className="w-full" onClick={() => void accept()} disabled={busy}>
      {busy && <Loader2 className="animate-spin" />}
      Accept &amp; join {orgName}
    </Button>
  );
}
