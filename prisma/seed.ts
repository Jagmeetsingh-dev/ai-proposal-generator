/*
  Idempotent system-template seed (upsert by unique `key`).

  `kind: "pipeline"` runs the canonical 4-document pipeline; `kind: "single"`
  generates one document. Singles ship in the template-gallery phase — they
  are seeded as `coming_soon` and flipped to `active` when their generation
  path lands. Run: npx prisma db seed
*/
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PrismaClient } from "@prisma/client";

try {
  const envFile = readFileSync(resolve(process.cwd(), ".env"), "utf8");
  for (const line of envFile.split(/\r?\n/)) {
    const match = /^\s*([\w.]+)\s*=\s*(.*)\s*$/.exec(line);
    if (!match) continue;
    const [, key, raw] = match;
    if (process.env[key] === undefined) {
      process.env[key] = raw.replace(/^["']|["']$/g, "");
    }
  }
} catch {
  // No .env — rely on the ambient environment.
}

const prisma = new PrismaClient();

interface SeedTemplate {
  key: string;
  name: string;
  description: string;
  icon: string; // lucide icon name
  category: string;
  kind: "pipeline" | "single";
  status: "active" | "coming_soon";
}

const TEMPLATES: SeedTemplate[] = [
  {
    key: "proposal-suite",
    name: "Client Proposal Suite",
    description:
      "One brief becomes four consistent documents: proposal, scope of work, contract, and invoice.",
    icon: "FileStack",
    category: "Sales",
    kind: "pipeline",
    status: "active",
  },
  // --- Curated singles (activated with the template gallery) ---------------
  {
    key: "nda",
    name: "Non-Disclosure Agreement",
    description: "A mutual NDA template covering confidentiality, term, and permitted use.",
    icon: "ShieldCheck",
    category: "Legal",
    kind: "single",
    status: "coming_soon",
  },
  {
    key: "quotation",
    name: "Quotation",
    description: "An itemized price quote with taxes and totals computed for you.",
    icon: "Calculator",
    category: "Finance",
    kind: "single",
    status: "coming_soon",
  },
  {
    key: "business-letter",
    name: "Business Letter",
    description: "A formal letter with your letterhead, structured and professionally worded.",
    icon: "Mail",
    category: "Business",
    kind: "single",
    status: "coming_soon",
  },
  {
    key: "meeting-minutes",
    name: "Meeting Minutes",
    description: "Attendees, decisions, and action items captured in a clean record.",
    icon: "ClipboardList",
    category: "Operations",
    kind: "single",
    status: "coming_soon",
  },
  {
    key: "cover-letter",
    name: "Cover Letter",
    description: "A tailored cover letter that matches a role and highlights your fit.",
    icon: "FileText",
    category: "Career",
    kind: "single",
    status: "coming_soon",
  },
  {
    key: "business-plan",
    name: "Business Plan Outline",
    description: "A structured plan: market, product, operations, and financial narrative.",
    icon: "TrendingUp",
    category: "Business",
    kind: "single",
    status: "coming_soon",
  },
  {
    key: "press-release",
    name: "Press Release",
    description: "An announcement in standard press format with quotes and boilerplate.",
    icon: "Megaphone",
    category: "Marketing",
    kind: "single",
    status: "coming_soon",
  },
  {
    key: "job-description",
    name: "Job Description",
    description: "A role summary with responsibilities, requirements, and benefits.",
    icon: "BriefcaseBusiness",
    category: "Operations",
    kind: "single",
    status: "coming_soon",
  },
  // --- Gallery roadmap (visible, not yet wired) -----------------------------
  {
    key: "service-agreement",
    name: "Service Agreement",
    description: "Ongoing services contract with SLAs and renewal terms.",
    icon: "Handshake",
    category: "Legal",
    kind: "single",
    status: "coming_soon",
  },
  {
    key: "privacy-policy",
    name: "Privacy Policy",
    description: "A privacy policy shaped to your product and data practices.",
    icon: "Lock",
    category: "Legal",
    kind: "single",
    status: "coming_soon",
  },
  {
    key: "terms-conditions",
    name: "Terms & Conditions",
    description: "Standard terms of service for your product or website.",
    icon: "Scale",
    category: "Legal",
    kind: "single",
    status: "coming_soon",
  },
  {
    key: "purchase-order",
    name: "Purchase Order",
    description: "An itemized PO with vendor details and delivery terms.",
    icon: "ShoppingCart",
    category: "Finance",
    kind: "single",
    status: "coming_soon",
  },
  {
    key: "estimate",
    name: "Estimate",
    description: "A ballpark cost estimate with assumptions spelled out.",
    icon: "Coins",
    category: "Finance",
    kind: "single",
    status: "coming_soon",
  },
  {
    key: "resume",
    name: "Resume",
    description: "A clean, modern resume built from your experience.",
    icon: "UserRound",
    category: "Career",
    kind: "single",
    status: "coming_soon",
  },
  {
    key: "statement-of-purpose",
    name: "Statement of Purpose",
    description: "A persuasive SOP for applications and admissions.",
    icon: "PenLine",
    category: "Career",
    kind: "single",
    status: "coming_soon",
  },
  {
    key: "recommendation-letter",
    name: "Recommendation Letter",
    description: "A strong, specific letter of recommendation.",
    icon: "Award",
    category: "Career",
    kind: "single",
    status: "coming_soon",
  },
  {
    key: "marketing-plan",
    name: "Marketing Plan",
    description: "Channels, campaigns, budget, and KPIs in one plan.",
    icon: "Target",
    category: "Marketing",
    kind: "single",
    status: "coming_soon",
  },
  {
    key: "case-study",
    name: "Case Study",
    description: "A customer story: challenge, solution, and measurable results.",
    icon: "BookOpen",
    category: "Marketing",
    kind: "single",
    status: "coming_soon",
  },
  {
    key: "project-report",
    name: "Project Report",
    description: "Status, milestones, risks, and next steps for stakeholders.",
    icon: "BarChart3",
    category: "Operations",
    kind: "single",
    status: "coming_soon",
  },
  {
    key: "project-charter",
    name: "Project Charter",
    description: "Scope, stakeholders, and success criteria to kick off a project.",
    icon: "Flag",
    category: "Operations",
    kind: "single",
    status: "coming_soon",
  },
  {
    key: "sop",
    name: "Standard Operating Procedure",
    description: "A step-by-step SOP your team can actually follow.",
    icon: "ListChecks",
    category: "Operations",
    kind: "single",
    status: "coming_soon",
  },
  {
    key: "grant-proposal",
    name: "Grant Proposal",
    description: "A funding proposal with objectives, budget, and impact.",
    icon: "HandCoins",
    category: "Business",
    kind: "single",
    status: "coming_soon",
  },
  {
    key: "consulting-proposal",
    name: "Consulting Proposal",
    description: "A focused consulting engagement proposal with deliverables.",
    icon: "Lightbulb",
    category: "Sales",
    kind: "single",
    status: "coming_soon",
  },
  {
    key: "requirement-spec",
    name: "Requirement Specification",
    description: "Functional and non-functional requirements, clearly organized.",
    icon: "FileCode2",
    category: "Operations",
    kind: "single",
    status: "coming_soon",
  },
];

async function main() {
  for (let index = 0; index < TEMPLATES.length; index++) {
    const { key, ...rest } = TEMPLATES[index];
    await prisma.template.upsert({
      where: { key },
      create: { key, ...rest, sortOrder: index },
      update: { ...rest, sortOrder: index },
    });
  }
  console.log(`Seeded ${TEMPLATES.length} system templates.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
