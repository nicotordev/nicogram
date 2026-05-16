-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_InstagramMedia" (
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
    "isPinned" BOOLEAN NOT NULL DEFAULT false,
    "isArchived" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "InstagramMedia_instagramAccountId_fkey" FOREIGN KEY ("instagramAccountId") REFERENCES "InstagramAccount" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_InstagramMedia" ("caption", "commentCount", "createdAt", "id", "instagramAccountId", "instagramMediaPk", "isArchived", "likeCount", "mediaType", "permalink", "shortcode", "takenAt", "thumbnailUrl", "updatedAt") SELECT "caption", "commentCount", "createdAt", "id", "instagramAccountId", "instagramMediaPk", "isArchived", "likeCount", "mediaType", "permalink", "shortcode", "takenAt", "thumbnailUrl", "updatedAt" FROM "InstagramMedia";
DROP TABLE "InstagramMedia";
ALTER TABLE "new_InstagramMedia" RENAME TO "InstagramMedia";
CREATE INDEX "InstagramMedia_instagramAccountId_isPinned_takenAt_idx" ON "InstagramMedia"("instagramAccountId", "isPinned", "takenAt");
CREATE INDEX "InstagramMedia_instagramAccountId_isArchived_idx" ON "InstagramMedia"("instagramAccountId", "isArchived");
CREATE UNIQUE INDEX "InstagramMedia_instagramAccountId_instagramMediaPk_key" ON "InstagramMedia"("instagramAccountId", "instagramMediaPk");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
