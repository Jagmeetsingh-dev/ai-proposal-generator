/*
  Warnings:

  - You are about to drop the column `contract` on the `Project` table. All the data in the column will be lost.
  - You are about to drop the column `invoice` on the `Project` table. All the data in the column will be lost.
  - You are about to drop the column `proposal` on the `Project` table. All the data in the column will be lost.
  - You are about to drop the column `sow` on the `Project` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX "Chat_title_trgm_idx";

-- DropIndex
DROP INDEX "Document_title_trgm_idx";

-- DropIndex
DROP INDEX "Message_content_trgm_idx";

-- DropIndex
DROP INDEX "Project_businessName_trgm_idx";

-- DropIndex
DROP INDEX "Project_clientName_trgm_idx";

-- AlterTable
ALTER TABLE "Project" DROP COLUMN "contract",
DROP COLUMN "invoice",
DROP COLUMN "proposal",
DROP COLUMN "sow";
