"use client";

import { ShieldAlert } from "lucide-react";

import { formatMoney } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import type { ContractDoc } from "@/lib/validation/documents";
import {
  DocPaper,
  DocLetterhead,
  DocTitle,
  SectionList,
  DocSectionHeading,
  DocTable,
} from "./DocChrome";

export function ContractView({
  doc,
  businessName,
  logo,
  onChange,
}: {
  doc: ContractDoc;
  businessName: string;
  logo?: string | null;
  onChange: (doc: ContractDoc) => void;
}) {
  const currency = doc.pricing.currency;

  return (
    <DocPaper>
      <DocLetterhead
        businessName={businessName}
        logo={logo}
        rightLabel="Effective date"
        rightValue={formatDate(doc.effectiveDate)}
      />
      <DocTitle>{doc.title}</DocTitle>

      <div className="mb-6 flex items-start gap-2 rounded-md border border-warning/30 bg-warning/5 p-3 font-sans text-xs text-warning">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          This is a template, not legal advice. Have a qualified attorney review
          it before signing or relying on it.
        </span>
      </div>

      <p className="mb-6 font-sans text-sm text-foreground/90">
        This Agreement is entered into between{" "}
        <strong>{doc.parties.provider}</strong> (&ldquo;Service Provider&rdquo;)
        and <strong>{doc.parties.client}</strong> (&ldquo;Client&rdquo;),
        effective {formatDate(doc.effectiveDate)}.
      </p>

      <SectionList
        sections={doc.sections}
        onChange={(sections) => onChange({ ...doc, sections })}
      />

      <DocSectionHeading>Pricing &amp; Payment Schedule</DocSectionHeading>
      <div className="mb-4 ml-auto max-w-xs font-sans text-sm">
        <div className="flex justify-between py-0.5">
          <span className="text-muted-foreground">Subtotal</span>
          <span>{formatMoney(doc.pricing.subtotal, currency)}</span>
        </div>
        {doc.pricing.taxAmount > 0 && (
          <div className="flex justify-between py-0.5">
            <span className="text-muted-foreground">
              Tax ({(doc.pricing.taxRate * 100).toFixed(0)}%)
            </span>
            <span>{formatMoney(doc.pricing.taxAmount, currency)}</span>
          </div>
        )}
        <div className="mt-1 flex justify-between border-t pt-2 text-base font-semibold">
          <span>Total</span>
          <span>{formatMoney(doc.pricing.total, currency)}</span>
        </div>
      </div>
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

      <div className="mt-12 grid grid-cols-2 gap-8 font-sans text-sm">
        <Signature label="Service Provider" name={doc.parties.provider} />
        <Signature label="Client" name={doc.parties.client} />
      </div>
    </DocPaper>
  );
}

function Signature({ label, name }: { label: string; name: string }) {
  return (
    <div>
      <div className="h-10 border-b" />
      <div className="mt-2 text-xs text-muted-foreground">{label}</div>
      <div className="font-medium">{name}</div>
      <div className="mt-1 text-xs text-muted-foreground">Date: ____________</div>
    </div>
  );
}
