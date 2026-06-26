import { Text, View, Image } from "@react-pdf/renderer";

import { styles } from "./styles";
import type { Section } from "@/lib/validation/documents";

export function pdfMoney(amount: number, currency: string): string {
  const n = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
  // Use the currency code (not symbol) so glyphs always render in Helvetica.
  return `${currency} ${n}`;
}

export function pdfDate(value: string | Date): string {
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function Letterhead({
  businessName,
  logo,
  rightLabel,
  rightValue,
  meta,
}: {
  businessName: string;
  logo?: string | null;
  rightLabel: string;
  rightValue: string;
  meta?: { label: string; value: string }[];
}) {
  return (
    <View style={styles.letterhead}>
      <View style={styles.brandRow}>
        {logo ? <Image src={logo} style={styles.logo} /> : null}
        <Text style={styles.brandName}>{businessName}</Text>
      </View>
      <View style={styles.headRight}>
        <Text style={styles.headLabel}>{rightLabel}</Text>
        <Text style={styles.headValue}>{rightValue}</Text>
        {meta?.map((m) => (
          <Text key={m.label} style={styles.metaLine}>
            {m.label}: {m.value}
          </Text>
        ))}
      </View>
    </View>
  );
}

export function SectionBlocks({ sections }: { sections: Section[] }) {
  return (
    <>
      {sections.map((s) => (
        <View key={s.id} wrap={false}>
          {s.heading ? (
            <Text style={styles.sectionHeading}>{s.heading}</Text>
          ) : null}
          {s.body
            ? s.body
                .split(/\n{2,}/)
                .filter(Boolean)
                .map((para, i) => (
                  <Text key={i} style={styles.body}>
                    {para.trim()}
                  </Text>
                ))
            : null}
        </View>
      ))}
    </>
  );
}

export function Bullets({ items }: { items: string[] }) {
  return (
    <View>
      {items.map((item, i) => (
        <View key={i} style={styles.listItem}>
          <Text style={styles.bullet}>•</Text>
          <Text style={[styles.td, { flex: 1 }]}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

export function PageFooter({ label }: { label: string }) {
  return (
    <View style={styles.pageNumber} fixed>
      <Text>{label}</Text>
      <Text
        render={({ pageNumber, totalPages }) =>
          `Page ${pageNumber} of ${totalPages}`
        }
      />
    </View>
  );
}
