/*
  Warnings:

  - You are about to drop the column `password` on the `InstagramAccount` table. All the data in the column will be lost.
  - Added the required column `passwordAuthTag` to the `InstagramAccount` table without a default value. This is not possible if the table is not empty.
  - Added the required column `passwordCipher` to the `InstagramAccount` table without a default value. This is not possible if the table is not empty.
  - Added the required column `passwordIv` to the `InstagramAccount` table without a default value. This is not possible if the table is not empty.

*/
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
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_InstagramAccount" ("createdAt", "id", "imageURL", "updatedAt", "username") SELECT "createdAt", "id", "imageURL", "updatedAt", "username" FROM "InstagramAccount";
DROP TABLE "InstagramAccount";
ALTER TABLE "new_InstagramAccount" RENAME TO "InstagramAccount";
CREATE UNIQUE INDEX "InstagramAccount_username_key" ON "InstagramAccount"("username");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
