import { Page, Text, View } from "@react-pdf/renderer";

import { styles } from "./styles";
import {
  Letterhead,
  SectionBlocks,
  Bullets,
  PageFooter,
  pdfMoney,
  pdfDate,
} from "./components";
import type { LoadedProject } from "@/lib/project";
import type {
  ProposalDoc,
  SowDoc,
  ContractDoc,
  InvoiceDoc,
} from "@/lib/validation/documents";
import type { Pricing, PaymentScheduleItem } from "@/lib/validation/plan";

function Totals({ pricing }: { pricing: Pricing }) {
  return (
    <View style={styles.totalsBox}>
      <View style={styles.totalsRow}>
        <Text style={styles.muted}>Subtotal</Text>
        <Text>{pdfMoney(pricing.subtotal, pricing.currency)}</Text>
      </View>
      {pricing.taxAmount > 0 && (
        <View style={styles.totalsRow}>
          <Text style={styles.muted}>
            Tax ({(pricing.taxRate * 100).toFixed(0)}%)
          </Text>
          <Text>{pdfMoney(pricing.taxAmount, pricing.currency)}</Text>
        </View>
      )}
      <View style={styles.totalsGrand}>
        <Text style={styles.grandLabel}>Total</Text>
        <Text style={styles.grandLabel}>
          {pdfMoney(pricing.total, pricing.currency)}
        </Text>
      </View>
    </View>
  );
}

function PaymentTable({
  schedule,
  currency,
}: {
  schedule: PaymentScheduleItem[];
  currency: string;
}) {
  return (
    <View>
      <View style={styles.tableHeadRow}>
        <Text style={[styles.th, { flex: 3 }]}>Installment</Text>
        <Text style={[styles.th, { flex: 3 }]}>Due</Text>
        <Text style={[styles.th, { flex: 1 }, styles.right]}>%</Text>
        <Text style={[styles.th, { flex: 2 }, styles.right]}>Amount</Text>
      </View>
      {schedule.map((p, i) => (
        <View key={i} style={styles.tableRow}>
          <Text style={[styles.td, { flex: 3 }]}>{p.label}</Text>
          <Text style={[styles.td, { flex: 3 }]}>{p.dueOn}</Text>
          <Text style={[styles.td, { flex: 1 }, styles.right]}>
            {p.percentage}%
          </Text>
          <Text style={[styles.td, { flex: 2 }, styles.right]}>
            {pdfMoney(p.amount, currency)}
          </Text>
        </View>
      ))}
    </View>
  );
}

function DeliverablesTable({
  deliverables,
}: {
  deliverables: { name: string; description: string; milestone: string }[];
}) {
  return (
    <View>
      <View style={styles.tableHeadRow}>
        <Text style={[styles.th, { flex: 2 }]}>Deliverable</Text>
        <Text style={[styles.th, { flex: 4 }]}>Description</Text>
        <Text style={[styles.th, { flex: 2 }]}>Milestone</Text>
      </View>
      {deliverables.map((d, i) => (
        <View key={i} style={styles.tableRow}>
          <Text style={[styles.td, { flex: 2, fontFamily: "Helvetica-Bold" }]}>
            {d.name}
          </Text>
          <Text style={[styles.td, { flex: 4 }]}>{d.description}</Text>
          <Text style={[styles.td, { flex: 2 }]}>{d.milestone}</Text>
        </View>
      ))}
    </View>
  );
}

export function ProposalPage({
  doc,
  project,
}: {
  doc: ProposalDoc;
  project: LoadedProject;
}) {
  return (
    <Page size="A4" style={styles.page}>
      <Letterhead
        businessName={project.businessName}
        logo={project.logo}
        rightLabel="Prepared for"
        rightValue={project.clientName}
        meta={[{ label: "Date", value: pdfDate(new Date()) }]}
      />
      <Text style={styles.title}>{doc.title}</Text>
      <SectionBlocks sections={doc.sections} />

      <Text style={styles.sectionHeading}>Deliverables</Text>
      <DeliverablesTable deliverables={doc.deliverables} />

      <Text style={styles.sectionHeading}>Investment</Text>
      <Totals pricing={doc.pricing} />

      <Text style={styles.sectionHeading}>Payment Schedule</Text>
      <PaymentTable schedule={doc.paymentSchedule} currency={doc.pricing.currency} />

      <Text style={styles.sectionHeading}>Timeline</Text>
      <Text style={styles.body}>
        {pdfDate(doc.timeline.startDate)} – {pdfDate(doc.timeline.endDate)} (
        {doc.timeline.totalDays} days)
      </Text>

      <PageFooter label={`${project.businessName} — Proposal`} />
    </Page>
  );
}

export function SowPage({
  doc,
  project,
}: {
  doc: SowDoc;
  project: LoadedProject;
}) {
  return (
    <Page size="A4" style={styles.page}>
      <Letterhead
        businessName={project.businessName}
        logo={project.logo}
        rightLabel="Client"
        rightValue={project.clientName}
      />
      <Text style={styles.title}>{doc.title}</Text>
      <SectionBlocks sections={doc.sections} />

      <Text style={styles.sectionHeading}>Deliverables</Text>
      <DeliverablesTable deliverables={doc.deliverables} />

      <Text style={styles.sectionHeading}>Milestones &amp; Schedule</Text>
      <View style={styles.tableHeadRow}>
        <Text style={[styles.th, { flex: 2 }]}>Milestone</Text>
        <Text style={[styles.th, { flex: 5 }]}>Description</Text>
        <Text style={[styles.th, { flex: 1 }, styles.right]}>Days</Text>
      </View>
      {doc.milestones.map((m, i) => (
        <View key={i} style={styles.tableRow}>
          <Text style={[styles.td, { flex: 2, fontFamily: "Helvetica-Bold" }]}>
            {m.name}
          </Text>
          <Text style={[styles.td, { flex: 5 }]}>{m.description}</Text>
          <Text style={[styles.td, { flex: 1 }, styles.right]}>
            {m.durationDays}
          </Text>
        </View>
      ))}

      <Text style={styles.sectionHeading}>Exclusions</Text>
      <Bullets items={doc.exclusions} />

      <Text style={styles.sectionHeading}>Assumptions</Text>
      <Bullets items={doc.assumptions} />

      <PageFooter label={`${project.businessName} — Scope of Work`} />
    </Page>
  );
}

export function ContractPage({
  doc,
  project,
}: {
  doc: ContractDoc;
  project: LoadedProject;
}) {
  return (
    <Page size="A4" style={styles.page}>
      <Letterhead
        businessName={project.businessName}
        logo={project.logo}
        rightLabel="Effective date"
        rightValue={pdfDate(doc.effectiveDate)}
      />
      <Text style={styles.title}>{doc.title}</Text>

      <View style={styles.disclaimer}>
        <Text>
          This is a template, not legal advice. Have a qualified attorney review
          it before signing or relying on it.
        </Text>
      </View>

      <Text style={styles.body}>
        This Agreement is entered into between {doc.parties.provider}{" "}
        (&quot;Service Provider&quot;) and {doc.parties.client}{" "}
        (&quot;Client&quot;), effective {pdfDate(doc.effectiveDate)}.
      </Text>

      <SectionBlocks sections={doc.sections} />

      <Text style={styles.sectionHeading}>Pricing &amp; Payment Schedule</Text>
      <Totals pricing={doc.pricing} />
      <View style={{ marginTop: 10 }}>
        <PaymentTable
          schedule={doc.paymentSchedule}
          currency={doc.pricing.currency}
        />
      </View>

      <View style={styles.signatureRow}>
        <View style={styles.signatureBox}>
          <View style={styles.signatureLine} />
          <Text style={[styles.muted, { marginTop: 4, fontSize: 8 }]}>
            Service Provider
          </Text>
          <Text style={{ fontFamily: "Helvetica-Bold" }}>
            {doc.parties.provider}
          </Text>
        </View>
        <View style={styles.signatureBox}>
          <View style={styles.signatureLine} />
          <Text style={[styles.muted, { marginTop: 4, fontSize: 8 }]}>
            Client
          </Text>
          <Text style={{ fontFamily: "Helvetica-Bold" }}>
            {doc.parties.client}
          </Text>
        </View>
      </View>

      <PageFooter label={`${project.businessName} — Agreement`} />
    </Page>
  );
}

export function InvoicePage({
  doc,
  project,
}: {
  doc: InvoiceDoc;
  project: LoadedProject;
}) {
  const currency = doc.pricing.currency;
  return (
    <Page size="A4" style={styles.page}>
      <Letterhead
        businessName={doc.billedFrom}
        logo={project.logo}
        rightLabel="Invoice"
        rightValue={doc.invoiceNumber}
        meta={[
          { label: "Issued", value: pdfDate(doc.issueDate) },
          { label: "Due", value: pdfDate(doc.dueDate) },
        ]}
      />
      <Text style={styles.title}>{doc.title}</Text>

      <View style={{ marginBottom: 14 }}>
        <Text style={styles.headLabel}>Billed to</Text>
        <Text style={styles.headValue}>{doc.billedTo}</Text>
      </View>

      <View style={styles.tableHeadRow}>
        <Text style={[styles.th, { flex: 5 }]}>Description</Text>
        <Text style={[styles.th, { flex: 1 }, styles.right]}>Qty</Text>
        <Text style={[styles.th, { flex: 2 }, styles.right]}>Unit</Text>
        <Text style={[styles.th, { flex: 2 }, styles.right]}>Total</Text>
      </View>
      {doc.lineItems.map((li, i) => (
        <View key={i} style={styles.tableRow}>
          <Text style={[styles.td, { flex: 5 }]}>{li.description}</Text>
          <Text style={[styles.td, { flex: 1 }, styles.right]}>
            {li.quantity}
          </Text>
          <Text style={[styles.td, { flex: 2 }, styles.right]}>
            {pdfMoney(li.unitPrice, currency)}
          </Text>
          <Text style={[styles.td, { flex: 2 }, styles.right]}>
            {pdfMoney(li.total, currency)}
          </Text>
        </View>
      ))}

      <Totals pricing={doc.pricing} />

      <Text style={styles.sectionHeading}>Payment Instructions</Text>
      <Text style={styles.body}>{doc.paymentInstructions}</Text>
      {doc.notes ? (
        <Text style={[styles.body, styles.muted, { fontSize: 9 }]}>
          {doc.notes}
        </Text>
      ) : null}

      <PageFooter label={`${doc.billedFrom} — ${doc.invoiceNumber}`} />
    </Page>
  );
}
