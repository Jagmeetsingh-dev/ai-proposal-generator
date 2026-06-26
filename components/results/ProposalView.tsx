"use client";

import { formatMoney } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import type { ProposalDoc } from "@/lib/validation/documents";
import {
  DocPaper,
  DocLetterhead,
  DocTitle,
  SectionList,
  DocSectionHeading,
  DocTable,
} from "./DocChrome";

export function ProposalView({
  doc,
  businessName,
  clientName,
  logo,
  onChange,
}: {
  doc: ProposalDoc;
  businessName: string;
  clientName: string;
  logo?: string | null;
  onChange: (doc: ProposalDoc) => void;
}) {
  const currency = doc.pricing.currency;

  return (
    <DocPaper>
      <DocLetterhead
        businessName={businessName}
        logo={logo}
        rightLabel="Prepared for"
        rightValue={clientName}
        meta={[{ label: "Date", value: formatDate(new Date()) }]}
      />
      <DocTitle>{doc.title}</DocTitle>

      <SectionList
        sections={doc.sections}
        onChange={(sections) => onChange({ ...doc, sections })}
      />

      <DocSectionHeading>Deliverables</DocSectionHeading>
      <DocTable
        head={
          <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th className="py-2 pr-4 font-medium">Deliverable</th>
            <th className="py-2 pr-4 font-medium">Description</th>
            <th className="py-2 font-medium">Milestone</th>
          </tr>
        }
      >
        {doc.deliverables.map((d, i) => (
          <tr key={i} className="border-b align-top last:border-0">
            <td className="py-2 pr-4 font-medium">{d.name}</td>
            <td className="py-2 pr-4 text-foreground/80">{d.description}</td>
            <td className="py-2 text-foreground/80">{d.milestone}</td>
          </tr>
        ))}
      </DocTable>

      <DocSectionHeading>Investment</DocSectionHeading>
      <div className="ml-auto max-w-xs font-sans text-sm">
        <Row label="Subtotal" value={formatMoney(doc.pricing.subtotal, currency)} />
        {doc.pricing.taxAmount > 0 && (
          <Row
            label={`Tax (${(doc.pricing.taxRate * 100).toFixed(0)}%)`}
            value={formatMoney(doc.pricing.taxAmount, currency)}
          />
        )}
        <div className="mt-1 flex justify-between border-t pt-2 text-base font-semibold">
          <span>Total</span>
          <span>{formatMoney(doc.pricing.total, currency)}</span>
        </div>
      </div>

      <DocSectionHeading>Payment Schedule</DocSectionHeading>
      <DocTable
        head={
          <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th className="py-2 pr-4 font-medium">Installment</th>
            <th className="py-2 pr-4 font-medium">Due</th>
            <th className="py-2 pr-4 text-right font-medium">%</th>
            <th className="py-2 text-right font-medium">Amount</th>
          </tr>
        }
      >
        {doc.paymentSchedule.map((p, i) => (
          <tr key={i} className="border-b last:border-0">
            <td className="py-2 pr-4 font-medium">{p.label}</td>
            <td className="py-2 pr-4 text-foreground/80">{p.dueOn}</td>
            <td className="py-2 pr-4 text-right">{p.percentage}%</td>
            <td className="py-2 text-right">{formatMoney(p.amount, currency)}</td>
          </tr>
        ))}
      </DocTable>

      <DocSectionHeading>Timeline</DocSectionHeading>
      <p className="font-sans text-sm text-foreground/90">
        {formatDate(doc.timeline.startDate)} &ndash;{" "}
        {formatDate(doc.timeline.endDate)} ({doc.timeline.totalDays} days)
      </p>
    </DocPaper>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between py-0.5">
      <span className="text-muted-foreground">{label}</span>
      <span>{value}</span>
    </div>
  );
}
