"use client";

import type { SowDoc } from "@/lib/validation/documents";
import {
  DocPaper,
  DocLetterhead,
  DocTitle,
  SectionList,
  DocSectionHeading,
  DocTable,
  EditableList,
} from "./DocChrome";

export function SowView({
  doc,
  businessName,
  clientName,
  logo,
  onChange,
}: {
  doc: SowDoc;
  businessName: string;
  clientName: string;
  logo?: string | null;
  onChange: (doc: SowDoc) => void;
}) {
  return (
    <DocPaper>
      <DocLetterhead
        businessName={businessName}
        logo={logo}
        rightLabel="Client"
        rightValue={clientName}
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

      <DocSectionHeading>Milestones &amp; Schedule</DocSectionHeading>
      <DocTable
        head={
          <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th className="py-2 pr-4 font-medium">Milestone</th>
            <th className="py-2 pr-4 font-medium">Description</th>
            <th className="py-2 text-right font-medium">Days</th>
          </tr>
        }
      >
        {doc.milestones.map((m, i) => (
          <tr key={i} className="border-b align-top last:border-0">
            <td className="py-2 pr-4 font-medium">{m.name}</td>
            <td className="py-2 pr-4 text-foreground/80">{m.description}</td>
            <td className="py-2 text-right">{m.durationDays}</td>
          </tr>
        ))}
      </DocTable>

      <div className="grid grid-cols-1 gap-8 sm:grid-cols-2">
        <div>
          <DocSectionHeading>What&apos;s Included</DocSectionHeading>
          <p className="font-sans text-sm text-foreground/80">
            All deliverables and milestones listed above.
          </p>
          <DocSectionHeading>Exclusions</DocSectionHeading>
          <EditableList
            items={doc.exclusions}
            onChange={(exclusions) => onChange({ ...doc, exclusions })}
          />
        </div>
        <div>
          <DocSectionHeading>Assumptions</DocSectionHeading>
          <EditableList
            items={doc.assumptions}
            onChange={(assumptions) => onChange({ ...doc, assumptions })}
          />
        </div>
      </div>
    </DocPaper>
  );
}
