import {
  encryptSessionCookies,
  type InstagramSessionCookie,
} from "@/lib/crypto-session";
import { appendAccountLog } from "@/lib/worker/account-logs";
import type { PrismaClient } from "../../../generated/prisma";

export async function finalizeLoginSuccess(
  prisma: PrismaClient,
  accountId: string,
  jobId: string,
  sessionCookies: InstagramSessionCookie[],
  username: string,
): Promise<void> {
  const encrypted = encryptSessionCookies(sessionCookies);
  const now = new Date();

  await prisma.$transaction([
    prisma.instagramAccountSession.upsert({
      where: { instagramAccountId: accountId },
      create: {
        instagramAccountId: accountId,
        ...encrypted,
        validatedAt: now,
      },
      update: {
        ...encrypted,
        validatedAt: now,
      },
    }),
    prisma.instagramAccount.update({
      where: { id: accountId },
      data: {
        status: "ACTIVE",
        statusReason: null,
        statusChangedAt: now,
        lastLoginAt: now,
        twoFactorCheckpointUrl: null,
        twoFactorCode: null,
        twoFactorCodeExpiresAt: null,
      },
    }),
    prisma.instagramLoginJob.update({
      where: { id: jobId },
      data: {
        status: "SUCCEEDED",
        completedAt: now,
        errorMessage: null,
      },
    }),
  ]);

  await appendAccountLog(
    prisma,
    accountId,
    "login_succeeded",
    "Sesión iniciada correctamente.",
    { metadata: { cookieCount: sessionCookies.length } },
  );

  console.log(`[ok] @${username} → ACTIVE`);
}

export async function finalizeTwoFactorRequired(
  prisma: PrismaClient,
  accountId: string,
  jobId: string,
  checkpointUrl: string,
  username: string,
): Promise<void> {
  const now = new Date();
  await prisma.$transaction([
    prisma.instagramAccount.update({
      where: { id: accountId },
      data: {
        status: "TWO_FACTOR_REQUIRED",
        statusReason: "Introduce el código 2FA en Nicogram.",
        statusChangedAt: now,
        twoFactorCheckpointUrl: checkpointUrl,
        twoFactorCode: null,
        twoFactorCodeExpiresAt: null,
      },
    }),
    prisma.instagramLoginJob.update({
      where: { id: jobId },
      data: {
        status: "WAITING_TWO_FACTOR",
        completedAt: null,
        errorMessage: "two_factor_required",
      },
    }),
  ]);
  await appendAccountLog(
    prisma,
    accountId,
    "two_factor_required",
    "Esperando código 2FA desde la interfaz.",
    { metadata: { checkpointUrl } },
  );
  console.log(`[2fa] @${username} → introduce el código en la UI`);
}
