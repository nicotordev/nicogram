-- CreateTable
CREATE TABLE "InstagramWorkflow" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "instagramAccountId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "config" JSONB NOT NULL,
    "lastRunAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "InstagramWorkflow_instagramAccountId_fkey" FOREIGN KEY ("instagramAccountId") REFERENCES "InstagramAccount" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "InstagramWorkflow_instagramAccountId_status_idx" ON "InstagramWorkflow"("instagramAccountId", "status");

-- CreateIndex
CREATE INDEX "InstagramWorkflow_instagramAccountId_createdAt_idx" ON "InstagramWorkflow"("instagramAccountId", "createdAt");
