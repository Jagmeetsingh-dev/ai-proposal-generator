import { Document, renderToBuffer } from "@react-pdf/renderer";

import type { LoadedProject } from "@/lib/project";
import type { DocType } from "@/lib/constants";
import type { QuotationDoc, SimpleDoc } from "@/lib/validation/documents";
import {
  ProposalPage,
  SowPage,
  ContractPage,
  InvoicePage,
} from "./pages";
import { GenericDocPage } from "./genericPage";

function pageFor(doc: DocType, project: LoadedProject) {
  switch (doc) {
    case "proposal":
      return project.proposal ? (
        <ProposalPage doc={project.proposal} project={project} />
      ) : null;
    case "sow":
      return project.sow ? (
        <SowPage doc={project.sow} project={project} />
      ) : null;
    case "contract":
      return project.contract ? (
        <ContractPage doc={project.contract} project={project} />
      ) : null;
    case "invoice":
      return project.invoice ? (
        <InvoicePage doc={project.invoice} project={project} />
      ) : null;
  }
}

export async function renderDocPdf(
  project: LoadedProject,
  doc: DocType
): Promise<Buffer> {
  const page = pageFor(doc, project);
  return renderToBuffer(<Document>{page}</Document>);
}

const ALL_ORDER: DocType[] = ["proposal", "sow", "contract", "invoice"];

export async function renderAllPdf(project: LoadedProject): Promise<Buffer> {
  const pages = ALL_ORDER.map((d) => pageFor(d, project)).filter(Boolean);
  return renderToBuffer(<Document>{pages}</Document>);
}

// Standalone template documents (NDA, quotation, letters…) render through
// one generic page.
export async function renderGenericDocPdf(opts: {
  doc: SimpleDoc | QuotationDoc;
  businessName: string;
  clientName: string;
  logo?: string | null;
  docLabel: string;
}): Promise<Buffer> {
  return renderToBuffer(
    <Document>
      <GenericDocPage {...opts} />
    </Document>
  );
}
