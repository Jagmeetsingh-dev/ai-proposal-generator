import { Page, Text, View } from "@react-pdf/renderer";

import { styles } from "./styles";
import { Letterhead, PageFooter, SectionBlocks, pdfDate, pdfMoney } from "./components";
import type { QuotationDoc, SimpleDoc } from "@/lib/validation/documents";

// One generic page renders every single-document template (NDA, letters,
// quotations…): title + sections, plus an itemized pricing table when the
// content carries one. Per-type pages can be added later for docs that earn it.
export function GenericDocPage({
  doc,
  businessName,
  clientName,
  logo,
  docLabel,
}: {
  doc: SimpleDoc | QuotationDoc;
  businessName: string;
  clientName: string;
  logo?: string | null;
  docLabel: string;
}) {
  const quotation = "pricing" in doc && "lineItems" in doc ? doc : null;

  return (
    <Page size="A4" style={styles.page}>
      <Letterhead
        businessName={businessName === "—" ? docLabel : businessName}
        logo={logo}
        rightLabel={clientName !== "—" ? "Prepared for" : "Document"}
        rightValue={clientName !== "—" ? clientName : docLabel}
        meta={[{ label: "Date", value: pdfDate(new Date()) }]}
      />
      <Text style={styles.title}>{doc.title}</Text>
      <SectionBlocks sections={doc.sections} />

      {quotation && (
        <View>
          <Text style={styles.sectionHeading}>Itemized Pricing</Text>
          <View style={styles.tableHeadRow}>
            <Text style={[styles.th, { flex: 5 }]}>Description</Text>
            <Text style={[styles.th, { flex: 1 }, styles.right]}>Qty</Text>
            <Text style={[styles.th, { flex: 2 }, styles.right]}>Unit</Text>
            <Text style={[styles.th, { flex: 2 }, styles.right]}>Total</Text>
          </View>
          {quotation.lineItems.map((li, i) => (
            <View key={i} style={styles.tableRow}>
              <Text style={[styles.td, { flex: 5 }]}>{li.description}</Text>
              <Text style={[styles.td, { flex: 1 }, styles.right]}>
                {li.quantity}
              </Text>
              <Text style={[styles.td, { flex: 2 }, styles.right]}>
                {pdfMoney(li.unitPrice, quotation.pricing.currency)}
              </Text>
              <Text style={[styles.td, { flex: 2 }, styles.right]}>
                {pdfMoney(li.total, quotation.pricing.currency)}
              </Text>
            </View>
          ))}
          <View style={styles.totalsBox}>
            <View style={styles.totalsRow}>
              <Text style={styles.muted}>Subtotal</Text>
              <Text>
                {pdfMoney(quotation.pricing.subtotal, quotation.pricing.currency)}
              </Text>
            </View>
            {quotation.pricing.taxAmount > 0 && (
              <View style={styles.totalsRow}>
                <Text style={styles.muted}>
                  Tax ({(quotation.pricing.taxRate * 100).toFixed(0)}%)
                </Text>
                <Text>
                  {pdfMoney(quotation.pricing.taxAmount, quotation.pricing.currency)}
                </Text>
              </View>
            )}
            <View style={styles.totalsGrand}>
              <Text style={styles.grandLabel}>Total</Text>
              <Text style={styles.grandLabel}>
                {pdfMoney(quotation.pricing.total, quotation.pricing.currency)}
              </Text>
            </View>
          </View>
        </View>
      )}

      <PageFooter label={doc.title} />
    </Page>
  );
}
