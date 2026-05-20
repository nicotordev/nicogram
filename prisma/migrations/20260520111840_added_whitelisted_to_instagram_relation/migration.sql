-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_InstagramRelation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "instagramAccountId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "instagramPk" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "fullName" TEXT,
    "imageURL" TEXT,
    "isVerified" BOOLEAN NOT NULL DEFAULT false,
    "isPrivate" BOOLEAN NOT NULL DEFAULT false,
    "whitelisted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "InstagramRelation_instagramAccountId_fkey" FOREIGN KEY ("instagramAccountId") REFERENCES "InstagramAccount" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_InstagramRelation" ("createdAt", "fullName", "id", "imageURL", "instagramAccountId", "instagramPk", "isPrivate", "isVerified", "kind", "updatedAt", "username") SELECT "createdAt", "fullName", "id", "imageURL", "instagramAccountId", "instagramPk", "isPrivate", "isVerified", "kind", "updatedAt", "username" FROM "InstagramRelation";
DROP TABLE "InstagramRelation";
ALTER TABLE "new_InstagramRelation" RENAME TO "InstagramRelation";
CREATE INDEX "InstagramRelation_instagramAccountId_kind_idx" ON "InstagramRelation"("instagramAccountId", "kind");
CREATE INDEX "InstagramRelation_instagramAccountId_username_idx" ON "InstagramRelation"("instagramAccountId", "username");
CREATE UNIQUE INDEX "InstagramRelation_instagramAccountId_kind_username_key" ON "InstagramRelation"("instagramAccountId", "kind", "username");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
