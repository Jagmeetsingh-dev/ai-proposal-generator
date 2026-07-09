// Code-side registry for single-document templates, keyed to the seeded
// Template rows (prisma/seed.ts). Each entry drives three things:
//   - the chat system prompt (what the assistant must collect),
//   - the generation prompt (persona + outline),
//   - the gallery preview (outline).
// Client-safe: pure data, no server imports.

export interface SingleTemplateDef {
  key: string;
  label: string;
  /* Priced template: line items are required and totals are computed in code */
  financial: boolean;
  /* What the assistant must collect before generating, for the system prompt */
  slots: string;
  /* Expected section outline — guides generation and powers the preview */
  outline: string[];
  /* Generation persona + document-specific instructions */
  persona: string;
}

export const SINGLE_TEMPLATES: Record<string, SingleTemplateDef> = {
  nda: {
    key: "nda",
    label: "Non-Disclosure Agreement",
    financial: false,
    slots:
      "both party names, what confidential information is being shared and why, the term (how long it stays confidential), and the governing jurisdiction if the user has one",
    outline: [
      "Parties & Purpose",
      "Definition of Confidential Information",
      "Obligations of the Receiving Party",
      "Exclusions",
      "Term & Termination",
      "Return of Materials",
      "Remedies",
      "General Provisions",
    ],
    persona:
      "You draft clear, balanced mutual NDAs. Use plain legal English. Where a detail was not provided (e.g. jurisdiction), keep a bracketed placeholder like [Governing jurisdiction]. This is a template, not legal advice — never claim otherwise.",
  },
  quotation: {
    key: "quotation",
    label: "Quotation",
    financial: true,
    slots:
      "who the quote is for, each priced item (description, quantity, unit price), the currency, any tax rate, and how long the quote is valid",
    outline: [
      "Introduction",
      "Scope of This Quotation",
      "Terms & Validity",
      "Next Steps",
    ],
    persona:
      "You write crisp, professional price quotations. The narrative frames the offer; NEVER restate specific prices or totals in prose — the itemized table is rendered separately from structured data.",
  },
  "business-letter": {
    key: "business-letter",
    label: "Business Letter",
    financial: false,
    slots:
      "who it is from and to, the purpose of the letter, the key points to make, and the desired tone (formal or cordial)",
    outline: ["Opening", "Body", "Closing"],
    persona:
      "You write polished business correspondence: direct, courteous, and structured. One idea per paragraph, a clear ask, and a professional sign-off.",
  },
  "meeting-minutes": {
    key: "meeting-minutes",
    label: "Meeting Minutes",
    financial: false,
    slots:
      "the meeting date and purpose, who attended, the topics discussed, decisions made, and action items with owners",
    outline: [
      "Meeting Details",
      "Attendees",
      "Discussion Summary",
      "Decisions",
      "Action Items",
      "Next Meeting",
    ],
    persona:
      "You produce clean, factual meeting minutes. Neutral tone, past tense, no editorializing. Action items name an owner and a due date when given.",
  },
  "cover-letter": {
    key: "cover-letter",
    label: "Cover Letter",
    financial: false,
    slots:
      "the role and company applied to, the applicant's relevant experience and strongest achievements, and why they want this role",
    outline: ["Opening Hook", "Why I Fit", "Why This Company", "Closing"],
    persona:
      "You write compelling, specific cover letters. No clichés, no generic flattery — concrete achievements tied to the role's needs. Confident but never arrogant.",
  },
  "business-plan": {
    key: "business-plan",
    label: "Business Plan Outline",
    financial: false,
    slots:
      "the business idea, target market, revenue model, competition, what stage it is at, and what the plan will be used for (investors, bank, internal)",
    outline: [
      "Executive Summary",
      "Problem & Opportunity",
      "Product / Service",
      "Market & Competition",
      "Business Model",
      "Go-to-Market",
      "Operations & Team",
      "Financial Narrative",
      "Risks & Mitigations",
    ],
    persona:
      "You draft structured business plan narratives. Grounded and specific to what the user shared; flag assumptions explicitly rather than inventing market numbers.",
  },
  "press-release": {
    key: "press-release",
    label: "Press Release",
    financial: false,
    slots:
      "what is being announced, the company, the launch/announcement date, a quotable spokesperson (name + role), and the key facts",
    outline: [
      "Headline & Dateline",
      "Lead Paragraph",
      "Details & Context",
      "Quote",
      "Boilerplate",
      "Media Contact",
    ],
    persona:
      "You write standard-format press releases: inverted pyramid, newsworthy lead, one strong quote attributed to the spokesperson, and a company boilerplate.",
  },
  "job-description": {
    key: "job-description",
    label: "Job Description",
    financial: false,
    slots:
      "the role title, the company and what it does, key responsibilities, must-have requirements, nice-to-haves, and anything on compensation/benefits/location",
    outline: [
      "About the Role",
      "About the Company",
      "Responsibilities",
      "Requirements",
      "Nice to Have",
      "Benefits & Compensation",
      "How to Apply",
    ],
    persona:
      "You write inclusive, concrete job descriptions. Active voice, realistic requirements (no laundry lists), and honest selling points.",
  },
};

export const SINGLE_TEMPLATE_KEYS = Object.keys(SINGLE_TEMPLATES) as [
  string,
  ...string[],
];

export const PIPELINE_DOC_TYPES = new Set([
  "proposal",
  "sow",
  "contract",
  "invoice",
]);
