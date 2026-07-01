-- CreateTable
CREATE TABLE "Project" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "businessName" TEXT NOT NULL,
    "clientName" TEXT NOT NULL,
    "requirements" TEXT NOT NULL,
    "budgetAmount" DOUBLE PRECISION NOT NULL,
    "budgetCurrency" TEXT NOT NULL DEFAULT 'USD',
    "budgetIsRange" BOOLEAN NOT NULL DEFAULT false,
    "budgetMax" DOUBLE PRECISION,
    "startDate" TIMESTAMP(3),
    "durationDays" INTEGER,
    "logo" TEXT,
    "plan" JSONB,
    "proposal" JSONB,
    "sow" JSONB,
    "contract" JSONB,
    "invoice" JSONB,
    "status" TEXT NOT NULL DEFAULT 'draft',

    CONSTRAINT "Project_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Project_status_idx" ON "Project"("status");

-- CreateIndex
CREATE INDEX "Project_createdAt_idx" ON "Project"("createdAt");
