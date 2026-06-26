"use client";

import { Plus, Trash2 } from "lucide-react";

import { formatMoney, currencySymbol } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import {
  recomputeInvoicePricing,
  round2,
  type InvoiceDoc,
} from "@/lib/validation/documents";
import { AutoTextarea } from "@/components/ui/auto-textarea";
import {
  DocPaper,
  DocLetterhead,
  DocTitle,
  DocSectionHeading,
} from "./DocChrome";

export function InvoiceView({
  doc,
  logo,
  onChange,
}: {
  doc: InvoiceDoc;
  logo?: string | null;
  onChange: (doc: InvoiceDoc) => void;
}) {
  const currency = doc.pricing.currency;

  function recalc(next: InvoiceDoc): InvoiceDoc {
    return {
      ...next,
      pricing: recomputeInvoicePricing(
        next.lineItems,
        next.pricing.taxRate,
        currency
      ),
    };
  }

  function updateItem(
    i: number,
    field: "description" | "quantity" | "unitPrice",
    raw: string
  ) {
    const items = doc.lineItems.slice();
    const item = { ...items[i] };
    if (field === "description") {
      item.description = raw;
    } else {
      const n = Number(raw);
      const val = Number.isFinite(n) ? n : 0;
      if (field === "quantity") item.quantity = val;
      else item.unitPrice = val;
      item.total = round2(item.quantity * item.unitPrice);
    }
    items[i] = item;
    onChange(recalc({ ...doc, lineItems: items }));
  }

  function addItem() {
    const items = [
      ...doc.lineItems,
      { description: "New item", quantity: 1, unitPrice: 0, total: 0 },
    ];
    onChange(recalc({ ...doc, lineItems: items }));
  }

  function removeItem(i: number) {
    const items = doc.lineItems.filter((_, idx) => idx !== i);
    onChange(recalc({ ...doc, lineItems: items }));
  }

  function setTaxRatePct(raw: string) {
    const pct = Number(raw);
    const rate = Number.isFinite(pct) ? pct / 100 : 0;
    onChange(
      recalc({ ...doc, pricing: { ...doc.pricing, taxRate: rate } })
    );
  }

  return (
    <DocPaper>
      <DocLetterhead
        businessName={doc.billedFrom}
        logo={logo}
        rightLabel="Invoice"
        rightValue={doc.invoiceNumber}
        meta={[
          { label: "Issued", value: formatDate(doc.issueDate) },
          { label: "Due", value: formatDate(doc.dueDate) },
        ]}
      />
      <DocTitle>{doc.title}</DocTitle>

      <div className="mb-8 grid grid-cols-2 gap-6 font-sans text-sm">
        <LabeledInput
          label="Billed to"
          value={doc.billedTo}
          onChange={(v) => onChange({ ...doc, billedTo: v })}
        />
        <LabeledInput
          label="Invoice #"
          value={doc.invoiceNumber}
          onChange={(v) => onChange({ ...doc, invoiceNumber: v })}
        />
        <LabeledInput
          label="Issue date"
          type="date"
          value={doc.issueDate}
          onChange={(v) => onChange({ ...doc, issueDate: v })}
        />
        <LabeledInput
          label="Due date"
          type="date"
          value={doc.dueDate}
          onChange={(v) => onChange({ ...doc, dueDate: v })}
        />
      </div>

      <table className="w-full border-collapse font-sans text-sm">
        <thead>
          <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th className="py-2 pr-2 font-medium">Description</th>
            <th className="w-16 py-2 px-2 text-right font-medium">Qty</th>
            <th className="w-28 py-2 px-2 text-right font-medium">
              Unit ({currencySymbol(currency)})
            </th>
            <th className="w-28 py-2 pl-2 text-right font-medium">Total</th>
            <th className="w-8" />
          </tr>
        </thead>
        <tbody>
          {doc.lineItems.map((li, i) => (
            <tr key={i} className="border-b align-top last:border-0">
              <td className="py-1.5 pr-2">
                <AutoTextarea
                  value={li.description}
                  onChange={(e) => updateItem(i, "description", e.target.value)}
                  className="px-1 text-foreground/90"
                />
              </td>
              <td className="py-1.5 px-2 text-right">
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={li.quantity}
                  onChange={(e) => updateItem(i, "quantity", e.target.value)}
                  className="w-full rounded-sm bg-transparent px-1 text-right outline-none focus:bg-accent/40 focus:ring-1 focus:ring-ring"
                />
              </td>
              <td className="py-1.5 px-2 text-right">
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={li.unitPrice}
                  onChange={(e) => updateItem(i, "unitPrice", e.target.value)}
                  className="w-full rounded-sm bg-transparent px-1 text-right outline-none focus:bg-accent/40 focus:ring-1 focus:ring-ring"
                />
              </td>
              <td className="py-1.5 pl-2 text-right tabular-nums">
                {formatMoney(li.total, currency)}
              </td>
              <td className="py-1.5 text-right">
                <button
                  type="button"
                  onClick={() => removeItem(i)}
                  className="text-muted-foreground hover:text-destructive"
                  aria-label="Remove line item"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <button
        type="button"
        onClick={addItem}
        className="mt-2 inline-flex items-center gap-1 font-sans text-xs text-muted-foreground hover:text-foreground"
      >
        <Plus className="h-3.5 w-3.5" /> Add line item
      </button>

      <div className="mt-6 ml-auto max-w-xs font-sans text-sm">
        <div className="flex justify-between py-0.5">
          <span className="text-muted-foreground">Subtotal</span>
          <span className="tabular-nums">
            {formatMoney(doc.pricing.subtotal, currency)}
          </span>
        </div>
        <div className="flex items-center justify-between py-0.5">
          <span className="flex items-center gap-1 text-muted-foreground">
            Tax
            <input
              type="number"
              min={0}
              step="any"
              value={round2(doc.pricing.taxRate * 100)}
              onChange={(e) => setTaxRatePct(e.target.value)}
              className="w-14 rounded-sm border bg-transparent px-1 text-right outline-none focus:ring-1 focus:ring-ring"
            />
            %
          </span>
          <span className="tabular-nums">
            {formatMoney(doc.pricing.taxAmount, currency)}
          </span>
        </div>
        <div className="mt-1 flex justify-between border-t pt-2 text-base font-semibold">
          <span>Total due</span>
          <span className="tabular-nums">
            {formatMoney(doc.pricing.total, currency)}
          </span>
        </div>
      </div>

      <DocSectionHeading>Payment Instructions</DocSectionHeading>
      <AutoTextarea
        value={doc.paymentInstructions}
        onChange={(e) =>
          onChange({ ...doc, paymentInstructions: e.target.value })
        }
        className="font-sans text-sm leading-relaxed text-foreground/90"
      />

      <div className="mt-4">
        <AutoTextarea
          value={doc.notes}
          onChange={(e) => onChange({ ...doc, notes: e.target.value })}
          className="font-sans text-sm italic text-muted-foreground"
          placeholder="Notes…"
        />
      </div>
    </DocPaper>
  );
}

function LabeledInput({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
}) {
  return (
    <label className="block">
      <span className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-sm border bg-transparent px-2 py-1 outline-none focus:ring-1 focus:ring-ring"
      />
    </label>
  );
}
