-- Trigram indexes make org-scoped ILIKE search fast without FTS infrastructure.
-- Neon supports pg_trgm out of the box.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS "Project_businessName_trgm_idx" ON "Project" USING GIN ("businessName" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "Project_clientName_trgm_idx" ON "Project" USING GIN ("clientName" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "Chat_title_trgm_idx" ON "Chat" USING GIN ("title" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "Message_content_trgm_idx" ON "Message" USING GIN ("content" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "Document_title_trgm_idx" ON "Document" USING GIN ("title" gin_trgm_ops);
