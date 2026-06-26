// Normalized input the generation pipeline works from.
export interface PipelineInput {
  businessName: string;
  clientName: string;
  requirements: string;
  budgetCurrency: string;
  budgetIsRange: boolean;
  budgetAmount: number;
  budgetMax?: number;
  startDate: string; // ISO date (YYYY-MM-DD)
  durationDays: number;
}
