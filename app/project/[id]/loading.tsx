export default function Loading() {
  return (
    <div className="min-h-screen">
      <div className="border-b">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
          <div className="h-8 w-48 animate-pulse rounded bg-muted" />
          <div className="h-8 w-32 animate-pulse rounded bg-muted" />
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-6 py-8">
        <div className="h-9 w-80 animate-pulse rounded bg-muted" />
        <div className="mx-auto mt-8 max-w-3xl space-y-4 rounded-lg border bg-card p-12">
          <div className="h-6 w-1/2 animate-pulse rounded bg-muted" />
          <div className="h-4 w-full animate-pulse rounded bg-muted" />
          <div className="h-4 w-full animate-pulse rounded bg-muted" />
          <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
        </div>
      </div>
    </div>
  );
}
