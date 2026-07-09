import { formatDistanceToNow } from "date-fns";
import { BarChart3 } from "lucide-react";

import { prisma } from "@/lib/db";
import { syncClerkToDb, getAuthContext } from "@/lib/auth";
import { planFor } from "@/lib/billing/plans";
import { periodStart, type Meter } from "@/lib/billing/quota";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Usage — Proposal Generator",
};

const METER_CARDS: {
  meter: Meter;
  label: string;
  period: "month" | "day";
  limitKey: "generationsPerMonth" | "aiActionsPerMonth" | "chatMessagesPerDay" | "exportsPerMonth";
}[] = [
  { meter: "generation", label: "Documents generated", period: "month", limitKey: "generationsPerMonth" },
  { meter: "ai_action", label: "AI actions", period: "month", limitKey: "aiActionsPerMonth" },
  { meter: "chat_message", label: "Chat messages (today)", period: "day", limitKey: "chatMessagesPerDay" },
  { meter: "export", label: "Exports", period: "month", limitKey: "exportsPerMonth" },
];

const METER_LABELS: Record<string, string> = {
  generation: "Generation",
  ai_action: "AI action",
  chat_message: "Chat message",
  export: "Export",
};

export default async function UsagePage() {
  await syncClerkToDb();
  const { orgId } = await getAuthContext();

  const [subscription, sums, recent] = await Promise.all([
    prisma.subscription.findUnique({
      where: { organizationId: orgId },
      select: { planKey: true },
    }),
    Promise.all(
      METER_CARDS.map((card) =>
        prisma.usageEvent.aggregate({
          where: {
            organizationId: orgId,
            meter: card.meter,
            createdAt: { gte: periodStart(card.period) },
          },
          _sum: { quantity: true },
        })
      )
    ),
    prisma.usageEvent.findMany({
      where: { organizationId: orgId },
      orderBy: { createdAt: "desc" },
      take: 12,
      select: { id: true, meter: true, quantity: true, createdAt: true },
    }),
  ]);

  const plan = planFor(subscription?.planKey);

  return (
    <main className="mx-auto max-w-5xl px-6 py-8">
      <div className="mb-6 flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Usage</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            How your organization is using the workspace this period.
          </p>
        </div>
        <Badge variant="outline">{plan.name} plan</Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {METER_CARDS.map((card, i) => {
          const used = sums[i]._sum.quantity ?? 0;
          const limit = plan.limits[card.limitKey];
          const pct =
            limit === null ? 0 : Math.min(100, Math.round((used / limit) * 100));
          return (
            <Card key={card.meter}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {card.label}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-2xl font-semibold tracking-tight">
                    {used}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    / {limit === null ? "unlimited" : limit}
                  </span>
                </div>
                {limit !== null && (
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-secondary">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all",
                        pct >= 90 ? "bg-warning" : "bg-primary"
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <h2 className="mb-3 mt-10 text-sm font-medium uppercase tracking-wider text-muted-foreground">
        Recent activity
      </h2>
      {recent.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No activity yet"
          description="Generate a document or start a chat and it will show up here."
        />
      ) : (
        <div className="divide-y rounded-xl border bg-card shadow-soft">
          {recent.map((event) => (
            <div
              key={event.id}
              className="flex items-center justify-between px-4 py-2.5 text-sm"
            >
              <span>
                {METER_LABELS[event.meter] ?? event.meter}
                {event.quantity > 1 ? ` ×${event.quantity}` : ""}
              </span>
              <span className="text-xs text-muted-foreground">
                {formatDistanceToNow(event.createdAt, { addSuffix: true })}
              </span>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
