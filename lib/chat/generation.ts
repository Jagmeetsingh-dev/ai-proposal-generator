// Shared vocabulary between the chat route's generation progress data parts
// and the components that render them.

export interface PipelineStepInfo {
  key: string;
  label: string;
}

export const PIPELINE_STEPS: PipelineStepInfo[] = [
  { key: "plan", label: "Project plan" },
  { key: "proposal", label: "Proposal" },
  { key: "sow", label: "Scope of Work" },
  { key: "contract", label: "Contract" },
  { key: "invoice", label: "Invoice" },
];

export interface GenerationProgressData {
  done: string[];
  failed: string | null;
}

export interface GeneratedDocumentsData {
  projectId: string;
  documents: { id: string; docType: string; title: string }[];
}
