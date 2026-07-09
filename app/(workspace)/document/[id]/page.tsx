import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download } from "lucide-react";

import { prisma, asJson } from "@/lib/db";
import { syncClerkToDb, getAuthContext } from "@/lib/auth";
import { formatMoney } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { QuotationDoc, SimpleDoc } from "@/lib/validation/documents";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Document — Proposal Generator",
};

// Reading view for standalone template documents (NDA, quotation, letters…).
// Rich editing arrives with the editor phase; pipeline documents keep their
// dedicated project workspace.
export default async function DocumentPage({
  params,
}: {
  params: { id: string };
}) {
  await syncClerkToDb();
  const { orgId } = await getAuthContext();

  const document = await prisma.document.findFirst({
    where: { id: params.id, organizationId: orgId },
    select: {
      id: true,
      docType: true,
      title: true,
      content: true,
      createdAt: true,
      projectId: true,
      project: { select: { businessName: true, clientName: true } },
    },
  });
  if (!document) notFound();

  const content = asJson<SimpleDoc | QuotationDoc>(document.content);
  if (!content) notFound();

  const quotation =
    "pricing" in content && "lineItems" in content
      ? (content as QuotationDoc)
      : null;

  return (
    <main className="mx-auto max-w-3xl px-6 py-8">
      <div className="mb-6 flex items-center justify-between">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Dashboard
        </Link>
        <Button asChild variant="outline" size="sm">
          <a
            href={`/api/export/${document.projectId}/${document.id}`}
            target="_blank"
            rel="noreferrer"
          >
            <Download />
            Export PDF
          </a>
        </Button>
      </div>

      <article className="doc-prose rounded-xl border bg-card p-8 shadow-soft sm:p-12">
        <header className="mb-8 flex items-start justify-between gap-4 border-b pb-6">
          <div>
            <p className="text-sm font-semibold">
              {document.project.businessName}
            </p>
            {document.project.clientName !== "—" && (
              <p className="text-sm text-muted-foreground">
                For {document.project.clientName}
              </p>
            )}
          </div>
          <div className="text-right">
            <Badge variant="outline" className="capitalize">
              {document.docType.replace(/-/g, " ")}
            </Badge>
            <p className="mt-1 text-xs text-muted-foreground">
              {formatDate(document.createdAt.toISOString())}
            </p>
          </div>
        </header>

        <h1 className="mb-6 font-serif text-2xl font-semibold tracking-tight">
          {content.title}
        </h1>

        <div className="space-y-6 font-serif">
          {content.sections.map((section) => (
            <section key={section.id}>
              {section.heading && (
                <h2 className="mb-2 text-lg font-semibold">
                  {section.heading}
                </h2>
              )}
              {section.body.split(/\n{2,}/).map((para, i) => (
                <p key={i} className="mb-3 leading-relaxed">
                  {para.trim()}
                </p>
              ))}
            </section>
          ))}
        </div>

        {quotation && (
          <div className="mt-8 border-t pt-6">
            <h2 className="mb-3 font-serif text-lg font-semibold">
              Itemized Pricing
            </h2>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="py-2 font-medium">Description</th>
                  <th className="py-2 text-right font-medium">Qty</th>
                  <th className="py-2 text-right font-medium">Unit</th>
                  <th className="py-2 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody>
                {quotation.lineItems.map((li, i) => (
                  <tr key={i} className="border-b border-border/60">
                    <td className="py-2">{li.description}</td>
                    <td className="py-2 text-right">{li.quantity}</td>
                    <td className="py-2 text-right">
                      {formatMoney(li.unitPrice, quotation.pricing.currency)}
                    </td>
                    <td className="py-2 text-right">
                      {formatMoney(li.total, quotation.pricing.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="ml-auto mt-4 max-w-xs space-y-1 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>Subtotal</span>
                <span>
                  {formatMoney(
                    quotation.pricing.subtotal,
                    quotation.pricing.currency
                  )}
                </span>
              </div>
              {quotation.pricing.taxAmount > 0 && (
                <div className="flex justify-between text-muted-foreground">
                  <span>Tax ({(quotation.pricing.taxRate * 100).toFixed(0)}%)</span>
                  <span>
                    {formatMoney(
                      quotation.pricing.taxAmount,
                      quotation.pricing.currency
                    )}
                  </span>
                </div>
              )}
              <div className="flex justify-between border-t pt-1 font-semibold">
                <span>Total</span>
                <span>
                  {formatMoney(
                    quotation.pricing.total,
                    quotation.pricing.currency
                  )}
                </span>
              </div>
            </div>
          </div>
        )}
      </article>
    </main>
  );
}
