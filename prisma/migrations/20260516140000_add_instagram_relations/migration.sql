-- CreateTable
CREATE TABLE "InstagramRelation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "instagramAccountId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "instagramPk" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "fullName" TEXT,
    "imageURL" TEXT,
    "isVerified" BOOLEAN NOT NULL DEFAULT false,
    "isPrivate" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "InstagramRelation_instagramAccountId_fkey" FOREIGN KEY ("instagramAccountId") REFERENCES "InstagramAccount" ("id") ON DELETE CASCADE ON UPDATE CASCADE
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
    "lastRelationsSyncedAt" DATETIME,
    "deletedAt" DATETIME,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "twoFactorCheckpointUrl" TEXT,
    "twoFactorCode" TEXT,
    "twoFactorCodeExpiresAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_InstagramAccount" ("biography", "createdAt", "deletedAt", "displayName", "followersCount", "followingCount", "groupLabel", "id", "imageURL", "instagramPk", "isPrivate", "isVerified", "lastLoginAt", "lastSyncedAt", "mediaCount", "notes", "passwordAuthTag", "passwordCipher", "passwordIv", "sortOrder", "status", "statusChangedAt", "statusReason", "twoFactorCheckpointUrl", "twoFactorCode", "twoFactorCodeExpiresAt", "updatedAt", "username") SELECT "biography", "createdAt", "deletedAt", "displayName", "followersCount", "followingCount", "groupLabel", "id", "imageURL", "instagramPk", "isPrivate", "isVerified", "lastLoginAt", "lastSyncedAt", "mediaCount", "notes", "passwordAuthTag", "passwordCipher", "passwordIv", "sortOrder", "status", "statusChangedAt", "statusReason", "twoFactorCheckpointUrl", "twoFactorCode", "twoFactorCodeExpiresAt", "updatedAt", "username" FROM "InstagramAccount";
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
CREATE UNIQUE INDEX "InstagramRelation_instagramAccountId_kind_username_key" ON "InstagramRelation"("instagramAccountId", "kind", "username");
CREATE INDEX "InstagramRelation_instagramAccountId_kind_idx" ON "InstagramRelation"("instagramAccountId", "kind");
CREATE INDEX "InstagramRelation_instagramAccountId_username_idx" ON "InstagramRelation"("instagramAccountId", "username");
