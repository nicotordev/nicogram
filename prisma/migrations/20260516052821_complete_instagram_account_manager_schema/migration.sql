/*
  Warnings:

  - You are about to drop the `InstagramAccountToken` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropIndex
DROP INDEX "InstagramAccountToken_instagramAccountId_key";

-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "InstagramAccountToken";
PRAGMA foreign_keys=on;

-- CreateTable
CREATE TABLE "InstagramAccountSession" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "instagramAccountId" TEXT NOT NULL,
    "cookiesCipher" TEXT NOT NULL,
    "cookiesIv" TEXT NOT NULL,
    "cookiesAuthTag" TEXT NOT NULL,
    "expiresAt" DATETIME,
    "validatedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "InstagramAccountSession_instagramAccountId_fkey" FOREIGN KEY ("instagramAccountId") REFERENCES "InstagramAccount" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "InstagramAccountProxy" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "instagramAccountId" TEXT NOT NULL,
    "protocol" TEXT NOT NULL DEFAULT 'http',
    "host" TEXT NOT NULL,
    "port" INTEGER NOT NULL,
    "username" TEXT,
    "passwordCipher" TEXT,
    "passwordIv" TEXT,
    "passwordAuthTag" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "InstagramAccountProxy_instagramAccountId_fkey" FOREIGN KEY ("instagramAccountId") REFERENCES "InstagramAccount" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "InstagramLoginJob" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "instagramAccountId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'QUEUED',
    "attempt" INTEGER NOT NULL DEFAULT 1,
    "errorMessage" TEXT,
    "startedAt" DATETIME,
    "completedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "InstagramLoginJob_instagramAccountId_fkey" FOREIGN KEY ("instagramAccountId") REFERENCES "InstagramAccount" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "InstagramAccountLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "instagramAccountId" TEXT NOT NULL,
    "level" TEXT NOT NULL DEFAULT 'INFO',
    "event" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "metadata" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "InstagramAccountLog_instagramAccountId_fkey" FOREIGN KEY ("instagramAccountId") REFERENCES "InstagramAccount" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_InstagramAccount" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "username" TEXT NOT NULL,
    "displayName" TEXT,
    "instagramPk" TEXT,
    "passwordCipher" TEXT NOT NULL,
    "passwordIv" TEXT NOT NULL,
    "passwordAuthTag" TEXT NOT NULL,
    "imageURL" TEXT,
    "biography" TEXT,
    "followersCount" INTEGER,
    "followingCount" INTEGER,
    "mediaCount" INTEGER,
    "isPrivate" BOOLEAN NOT NULL DEFAULT false,
    "isVerified" BOOLEAN NOT NULL DEFAULT false,
    "groupLabel" TEXT,
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "statusReason" TEXT,
    "statusChangedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastLoginAt" DATETIME,
    "lastSyncedAt" DATETIME,
    "deletedAt" DATETIME,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_InstagramAccount" ("createdAt", "id", "imageURL", "passwordAuthTag", "passwordCipher", "passwordIv", "status", "updatedAt", "username") SELECT "createdAt", "id", "imageURL", "passwordAuthTag", "passwordCipher", "passwordIv", "status", "updatedAt", "username" FROM "InstagramAccount";
DROP TABLE "InstagramAccount";
ALTER TABLE "new_InstagramAccount" RENAME TO "InstagramAccount";
CREATE UNIQUE INDEX "InstagramAccount_username_key" ON "InstagramAccount"("username");
CREATE UNIQUE INDEX "InstagramAccount_instagramPk_key" ON "InstagramAccount"("instagramPk");
CREATE INDEX "InstagramAccount_status_idx" ON "InstagramAccount"("status");
CREATE INDEX "InstagramAccount_status_sortOrder_idx" ON "InstagramAccount"("status", "sortOrder");
CREATE INDEX "InstagramAccount_groupLabel_idx" ON "InstagramAccount"("groupLabel");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "InstagramAccountSession_instagramAccountId_key" ON "InstagramAccountSession"("instagramAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "InstagramAccountProxy_instagramAccountId_key" ON "InstagramAccountProxy"("instagramAccountId");

-- CreateIndex
CREATE INDEX "InstagramLoginJob_instagramAccountId_status_idx" ON "InstagramLoginJob"("instagramAccountId", "status");

-- CreateIndex
CREATE INDEX "InstagramLoginJob_status_createdAt_idx" ON "InstagramLoginJob"("status", "createdAt");

-- CreateIndex
CREATE INDEX "InstagramAccountLog_instagramAccountId_createdAt_idx" ON "InstagramAccountLog"("instagramAccountId", "createdAt");

-- CreateIndex
CREATE INDEX "InstagramAccountLog_event_idx" ON "InstagramAccountLog"("event");
