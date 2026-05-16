-- AlterTable
ALTER TABLE "InstagramAccount" ADD COLUMN "twoFactorCheckpointUrl" TEXT;
ALTER TABLE "InstagramAccount" ADD COLUMN "twoFactorCode" TEXT;
ALTER TABLE "InstagramAccount" ADD COLUMN "twoFactorCodeExpiresAt" DATETIME;
