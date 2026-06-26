import Link from "next/link";
import { ArrowRight, FileText, FileCheck2, Scale, Receipt } from "lucide-react";

const documents = [
  {
    icon: FileText,
    name: "Proposal",
    description: "Problem understanding, approach, deliverables, pricing.",
  },
  {
    icon: FileCheck2,
    name: "Scope of Work",
    description: "Detailed deliverables, milestones, inclusions, acceptance.",
  },
  {
    icon: Scale,
    name: "Contract",
    description: "Parties, payment schedule, IP, revisions, termination.",
  },
  {
    icon: Receipt,
    name: "Invoice",
    description: "Line items, totals, due date, payment instructions.",
  },
];

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col px-6">
      <header className="flex items-center justify-between border-b py-5">
        <span className="text-sm font-semibold tracking-tight">
          Proposal Generator
        </span>
        <Link
          href="/new"
          className="text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          New proposal
        </Link>
      </header>

      <section className="flex flex-1 flex-col justify-center py-20">
        <p className="text-sm font-medium uppercase tracking-wider text-muted-foreground">
          For freelancers &amp; agencies
        </p>
        <h1 className="mt-3 max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">
          One brief in. Four client-ready documents out.
        </h1>
        <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground">
          Enter the requirements, budget, and timeline. We generate a single
          canonical plan, then derive a consistent proposal, scope of work,
          contract, and invoice from it — with matching numbers across all four.
        </p>

        <div className="mt-8">
          <Link
            href="/new"
            className="inline-flex items-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Create a proposal
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-16 grid grid-cols-1 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-2 lg:grid-cols-4">
          {documents.map((doc) => (
            <div key={doc.name} className="bg-card p-5">
              <doc.icon className="h-5 w-5 text-foreground" />
              <h3 className="mt-3 text-sm font-semibold">{doc.name}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {doc.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t py-5 text-xs text-muted-foreground">
        Generated documents are drafts. The contract template is not legal
        advice — have a professional review it before use.
      </footer>
    </main>
  );
}
