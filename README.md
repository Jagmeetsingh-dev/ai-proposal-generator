# AI Proposal Generator

Turn a short brief — requirements, budget, timeline — into four consistent,
client-ready documents: a **Proposal**, a **Scope of Work**, a **Contract**, and
an **Invoice**. Every document is editable inline and exportable to PDF.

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
- **Prisma** ORM — SQLite for dev (zero setup), portable to Postgres
- **OpenAI** API (`openai` SDK) for all generation — server-side only
- **@react-pdf/renderer** for PDF export
- **Zod** for validating structured model output and API payloads
- **react-hook-form** for the input form

## Setup

Requires Node 18.18+ (built and tested on Node 24).

```bash
# 1. Install dependencies (also generates the Prisma client)
npm install

# 2. Create your env file and add your OpenAI key
cp .env.example .env
#    then edit .env and set OPENAI_API_KEY=sk-...

# 3. Create the local SQLite database
npm run db:push

# 4. Run the dev server
npm run dev
```

Open <http://localhost:3000>, click **Create a proposal**, fill in the brief,
and generate. Generation takes up to ~1 minute (one plan call + four document
calls).

### Environment variables

| Variable         | Required | Default          | Notes                                   |
| ---------------- | -------- | ---------------- | --------------------------------------- |
| `OPENAI_API_KEY` | yes      | —                | Server-side only. Never exposed to the client. |
| `OPENAI_MODEL`   | no       | `gpt-4o`         | Any chat model that supports JSON mode. |
| `DATABASE_URL`   | yes      | `file:./dev.db`  | SQLite by default.                      |

## Switching to Postgres

The schema is kept Postgres-portable. To switch:

1. In `prisma/schema.prisma`, set `provider = "postgresql"`.
2. Set `DATABASE_URL` to your Postgres connection string.
3. (Optional) Change the JSON-bearing columns (`plan`, `proposal`, `sow`,
   `contract`, `invoice`) from `String` to the native `Json` type. The app layer
   in `lib/db.ts` handles (de)serialization; if you switch to native `Json`,
   remove the `stringifyJson`/`parseJson` calls at the call sites.
4. Run `npm run db:push` (or set up migrations with `prisma migrate`).

## Project structure

```
app/
  page.tsx                     Landing
  new/page.tsx                 Brief input form
  project/[id]/page.tsx        Tabbed, editable results workspace
  api/
    generate/route.ts          POST brief -> run pipeline -> save Project
    project/[id]/route.ts       GET project / PATCH document edits or status
    project/[id]/regenerate/    POST -> regenerate one document from the plan
    export/[id]/[doc]/route.ts  GET -> PDF for one document, or "all"
lib/
  ai/                          generatePlan, generateDocuments, pipeline, client
  pdf/                         @react-pdf/renderer templates per document
  validation/                  Zod schemas: brief, plan (+ constraints), documents
  db.ts, project.ts, constants.ts, format.ts
components/
  BriefForm.tsx                The input form (react-hook-form + zod)
  results/                     Workspace + per-document editable views
  ui/                          shadcn-style primitives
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

## Out of scope (v1)

Auth / multi-user accounts, saved templates/branding profiles, payment
collection, e-signature, multi-currency conversion, and team sharing. The data
model leaves room for a `userId` (commented in `prisma/schema.prisma`) so
multi-user can be added later.
```
