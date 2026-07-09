import Link from "next/link";
import { FileText } from "lucide-react";

// Centered, quiet canvas for all auth pages.
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <Link
        href="/"
        className="mb-8 flex items-center gap-2 text-sm font-semibold tracking-tight"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <FileText className="h-4 w-4" />
        </span>
        Proposal Generator
      </Link>
      <div className="w-full max-w-sm rounded-2xl border bg-card p-8 shadow-soft">
        {children}
      </div>
    </main>
  );
}
