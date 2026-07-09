# AI Document Workspace

A ChatGPT-style workspace for client documents. Describe the engagement in
chat — the assistant collects the brief conversationally and generates four
consistent, client-ready documents: a **Proposal**, a **Scope of Work**, a
**Contract**, and an **Invoice**. Standalone templates (NDA, Quotation,
Business Letter, Meeting Minutes, and more) generate single documents the same
way. Everything is editable in a rich per-section editor with autosave and
version history, and exportable to PDF, DOCX, Markdown, HTML, or plain text.

The workspace ships with:

- **Chat-first creation** — streaming conversations, slot-filling intake, live
  generation progress, and document cards linking into the workspace
  (`/chat/[id]`, Vercel AI SDK v5).
- **A template gallery** — search, categories, favorites, previews; "Use
  template" hands off into a pre-seeded chat (`/templates`).
- **Rich editing** — TipTap per-section editor (markdown in/out), per-section
  AI actions (rewrite, shorten, expand, tone, grammar, translate, regenerate),
  autosave, and restorable version history.
- **Global search** — Ctrl+K Spotlight-style palette over projects, chats,
  messages, documents, and templates (Postgres `pg_trgm`).
- **SaaS foundations** — Clerk organizations with role-based permissions
  (admin / manager / member / viewer), per-plan usage quotas with a live usage
  dashboard, a billing page ready for Stripe, rate-limit seams ready for
  Upstash, and an audit trail.

The classic form-based flow (`/new`) still works and shares the exact same
generation pipeline as chat.

## How it stays consistent

The core design rule: **one canonical structured plan, four derived documents.**

1. The brief is sent to the model once to produce a single canonical
   `ProjectPlan` (deliverables, milestones, line items, pricing, payment
   schedule, timeline). It is validated with Zod **and** a set of hard numeric
   constraints (line items sum to the subtotal, payments sum to the total,
   milestone durations sum to the timeline, etc.). If validation fails, the call
   is retried once with the specific errors fed back to the model.
2. The four documents are then generated **in parallel** from that plan. The
   model writes only the narrative prose; all numbers and tables (pricing,
   deliverables, milestones, payment schedule) are copied programmatically from
   the canonical plan. This is why the same budget, deliverables, and timeline
   appear **identically** across all four documents — they can't drift.

## Tech stack

- **Next.js 14** (App Router) + **TypeScript**
- **Tailwind CSS** + shadcn-style UI primitives
- **Prisma** ORM — managed **Postgres** (Neon)
- **Clerk** for authentication + organizations (multi-tenancy)
- **OpenAI** API (`openai` SDK) for all generation — server-side only
  (also works with any OpenAI-compatible endpoint, e.g. Gemini)
- **@react-pdf/renderer** for PDF export
- **Zod** for validating structured model output, API payloads, and env
- **Sentry** for error tracking (no-op without a DSN)
- **react-hook-form** for the input form

## Setup

Requires Node 18.18+ (built and tested on Node 24).

```bash
# 1. Install dependencies (also generates the Prisma client)
npm install

# 2. Create your env file and fill in the required values
cp .env.example .env
#    Postgres (DATABASE_URL + DIRECT_URL), an OpenAI-compatible key
#    (OPENAI_API_KEY), and Clerk keys (NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
#    CLERK_SECRET_KEY). See the table below.

# 3. Apply database migrations
npx prisma migrate deploy

# 4. Run the dev server
npm run dev
```

Open <http://localhost:3000>, click **Create a proposal**, fill in the brief,
and generate. Generation takes up to ~1 minute (one plan call + four document
calls).

### Environment variables

| Variable                            | Required | Notes                                                      |
| ----------------------------------- | -------- | ---------------------------------------------------------- |
| `DATABASE_URL`                      | yes      | Postgres **pooled** connection string (Neon).              |
| `DIRECT_URL`                        | yes      | Postgres **direct** connection; used by Prisma migrations. |
| `OPENAI_API_KEY`                    | yes      | Server-side only. Holds an OpenAI **or** Gemini key.       |
| `OPENAI_MODEL`                      | no       | Any chat model with JSON mode (default `gpt-4o`).          |
| `OPENAI_BASE_URL`                   | no       | Point at an OpenAI-compatible endpoint (e.g. Gemini).      |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | yes      | Clerk auth (publishable key).                              |
| `CLERK_SECRET_KEY`                  | yes      | Clerk auth (secret key).                                   |
| `SENTRY_DSN`                        | no       | Server/edge error tracking; no-op if unset.                |

## Database & migrations

The app uses managed **Postgres** (Neon). `DATABASE_URL` is the pooled
connection used at runtime; `DIRECT_URL` is the direct connection Prisma uses
for migrations. The document columns (`plan`, `proposal`, `sow`, `contract`,
`invoice`) are native `Json` (JSONB). Apply migrations with
`npx prisma migrate deploy` (production) or `npx prisma migrate dev` (locally,
when changing the schema).

## Project structure

```
app/
  page.tsx                       Landing (public)
  (workspace)/                   Authenticated shell: sidebar + command palette
    dashboard/                   Org-scoped project list (search, filter)
    chat/[id]/                   Streaming chat with document generation
    templates/                   Template gallery
    project/[id]/                Tabbed, editable results workspace
    document/[id]/               Reading view for standalone template docs
    new/                         Brief input form (legacy path, same pipeline)
    usage/  billing/  settings/  Plan usage, plan comparison, preferences
  api/
    chat/  chats/                Streaming completions + chat CRUD
    generate/                    POST brief -> run pipeline -> save Project
    project/[id]/                GET project / PATCH document edits or status
    project/[id]/regenerate/     POST -> regenerate one document from the plan
    document/[docId]/versions/   Version list, snapshot, restore
    ai/transform/                Per-section AI actions
    export/[id]/[doc]/           PDF / DOCX / MD / HTML / TXT (?format=)
    search/                      Org-scoped global search
lib/
  ai/                            plan + document generators, chat prompt, transforms
  billing/                       plan limits + quota enforcement + usage metering
  chat/                          message conversion, recency grouping
  export/                        block model + md/html/txt/docx serializers
  pdf/                           @react-pdf/renderer templates per document
  templates/                     single-document template registry
  validation/                    Zod schemas: brief, plan (+ constraints), documents
  documents.ts                   Document rows with legacy-column dual-read
  guard.ts / permissions.ts      Route guards + role -> permission matrix
components/
  shell/                         Sidebar, command palette, workspace shell
  chat/                          Chat view, markdown, progress, document cards
  editor/                        TipTap section editor, AI menu, version history
  results/                       Per-document editable views
  templates/  export/  ui/       Gallery, export menu, design-system primitives
```

## Available scripts

| Script             | Purpose                                  |
| ------------------ | ---------------------------------------- |
| `npm run dev`      | Start the dev server                     |
| `npm run build`    | Production build (runs `prisma generate`)|
| `npm run start`    | Serve the production build               |
| `npm run db:push`  | Sync the Prisma schema to the database   |
| `npm run db:studio`| Open Prisma Studio                       |
| `npm run lint`     | Lint                                     |

## Notes & disclaimers

- The generated **contract is a template, not legal advice.** Have a qualified
  attorney review it before signing or relying on it. This is surfaced in the UI
  and in the exported PDF.
- All model calls are **server-side**; the API key is never sent to the browser.

## Auth & multi-tenancy

Authentication and multi-tenant **organizations** are provided by **Clerk**.
Every signed-in user belongs to an organization, and all project data is scoped
to the caller's active organization — a project from another org reads as "not
found" (see `lib/guard.ts`, `lib/auth.ts`, `lib/project.ts`). The landing page
is public; everything else requires sign-in.

## Out of scope (for now)

Saved templates/branding profiles, payment collection, e-signature,
multi-currency conversion, background/async generation, and team roles beyond
Clerk's defaults.
```
