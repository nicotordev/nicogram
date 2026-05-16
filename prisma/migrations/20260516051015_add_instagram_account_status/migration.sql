-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_InstagramAccount" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "username" TEXT NOT NULL,
    "passwordCipher" TEXT NOT NULL,
    "passwordIv" TEXT NOT NULL,
    "passwordAuthTag" TEXT NOT NULL,
    "imageURL" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_InstagramAccount" ("createdAt", "id", "imageURL", "passwordAuthTag", "passwordCipher", "passwordIv", "updatedAt", "username") SELECT "createdAt", "id", "imageURL", "passwordAuthTag", "passwordCipher", "passwordIv", "updatedAt", "username" FROM "InstagramAccount";
DROP TABLE "InstagramAccount";
ALTER TABLE "new_InstagramAccount" RENAME TO "InstagramAccount";
CREATE UNIQUE INDEX "InstagramAccount_username_key" ON "InstagramAccount"("username");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
