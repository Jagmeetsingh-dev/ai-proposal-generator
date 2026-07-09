import { describe, expect, it } from "vitest";

import { parseInline, stripInline } from "@/lib/export/inline";
import { buildExportModel } from "@/lib/export/model";
import { renderMarkdown } from "@/lib/export/markdown";
import { renderHtml } from "@/lib/export/html";
import { renderText } from "@/lib/export/text";
import { renderDocx } from "@/lib/export/docx";
import type { InvoiceDoc, QuotationDoc } from "@/lib/validation/documents";

const INVOICE: InvoiceDoc = {
  title: "Invoice — Store Build",
  invoiceNumber: "INV-20260709-1234",
  billedFrom: "Acme Studio",
  billedTo: "Globex Corp",
  issueDate: "2026-07-09",
  dueDate: "2026-07-23",
  lineItems: [
    { description: "Design", quantity: 1, unitPrice: 4000, total: 4000 },
    { description: "Build", quantity: 2, unitPrice: 2000, total: 4000 },
  ],
  pricing: {
    currency: "USD",
    subtotal: 8000,
    taxRate: 0.1,
    taxAmount: 800,
    total: 8800,
  },
  paymentInstructions: "Wire to **Acme Studio**, account 12345.",
  notes: "Thanks!",
};

const QUOTATION: QuotationDoc = {
  title: "Quotation — Brand Refresh",
  sections: [
    {
      id: "q-1",
      heading: "Scope",
      body: "A full brand refresh with *modern* assets.\n\n- Logo suite\n- Style guide",
    },
  ],
  lineItems: [
    { description: "Logo suite", quantity: 1, unitPrice: 1500, total: 1500 },
  ],
  pricing: {
    currency: "EUR",
    subtotal: 1500,
    taxRate: 0,
    taxAmount: 0,
    total: 1500,
  },
};

describe("inline markdown parsing", () => {
  it("tokenizes bold, italic, code, and links", () => {
    const runs = parseInline("Send **now** to [Acme](https://acme.test) `today` _ok_");
    expect(runs).toEqual([
      { text: "Send " },
      { text: "now", bold: true },
      { text: " to " },
      { text: "Acme", href: "https://acme.test" },
      { text: " " },
      { text: "today", code: true },
      { text: " " },
      { text: "ok", italic: true },
    ]);
  });

  it("strips markdown for plain text", () => {
    expect(stripInline("**bold** and [link](https://x.test)")).toBe(
      "bold and link"
    );
  });
});

describe("export serializers", () => {
  const invoiceBlocks = buildExportModel("invoice", INVOICE);
  const quotationBlocks = buildExportModel("quotation", QUOTATION);

  it("markdown includes title, tables, and computed money strings", () => {
    const md = renderMarkdown(invoiceBlocks);
    expect(md).toContain("# Invoice — Store Build");
    expect(md).toContain("| Description | Qty | Unit | Total |");
    expect(md).toContain("$8,800.00");
  });

  it("html escapes content and renders tables", () => {
    const html = renderHtml(quotationBlocks, "quote");
    expect(html).toContain("<h1>Quotation — Brand Refresh</h1>");
    expect(html).toContain("<em>modern</em>");
    expect(html).toContain("<td>Logo suite</td>");
  });

  it("text strips markdown and keeps all facts", () => {
    const txt = renderText(invoiceBlocks);
    expect(txt).toContain("INVOICE — STORE BUILD");
    expect(txt).toContain("Wire to Acme Studio, account 12345.");
    expect(txt).not.toContain("**");
  });

  it("body bullet lines become list blocks", () => {
    const list = quotationBlocks.find((b) => b.kind === "list");
    expect(list).toBeTruthy();
    if (list?.kind === "list") {
      expect(list.items).toEqual(["Logo suite", "Style guide"]);
    }
  });

  it("docx packs a non-empty buffer", async () => {
    const buffer = await renderDocx(invoiceBlocks);
    expect(buffer.length).toBeGreaterThan(1000);
    // DOCX files are zip archives: PK magic bytes.
    expect(buffer[0]).toBe(0x50);
    expect(buffer[1]).toBe(0x4b);
  });
});
