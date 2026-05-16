-- CreateTable
CREATE TABLE "InstagramMedia" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "instagramAccountId" TEXT NOT NULL,
    "instagramMediaPk" TEXT NOT NULL,
    "shortcode" TEXT,
    "caption" TEXT,
    "mediaType" TEXT NOT NULL DEFAULT 'IMAGE',
    "thumbnailUrl" TEXT,
    "permalink" TEXT,
    "likeCount" INTEGER,
    "commentCount" INTEGER,
    "takenAt" DATETIME,
    "isArchived" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "InstagramMedia_instagramAccountId_fkey" FOREIGN KEY ("instagramAccountId") REFERENCES "InstagramAccount" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "InstagramMedia_instagramAccountId_takenAt_idx" ON "InstagramMedia"("instagramAccountId", "takenAt");

-- CreateIndex
CREATE INDEX "InstagramMedia_instagramAccountId_isArchived_idx" ON "InstagramMedia"("instagramAccountId", "isArchived");

-- CreateIndex
CREATE UNIQUE INDEX "InstagramMedia_instagramAccountId_instagramMediaPk_key" ON "InstagramMedia"("instagramAccountId", "instagramMediaPk");
