"use server";

import { prisma } from "@/lib/prisma";
import { triggerInstagramWorker } from "@/lib/worker/trigger-instagram-worker";
import { revalidatePath } from "next/cache";

const CODE_TTL_MS = 10 * 60 * 1000;

export type SubmitTwoFactorCodeResult =
  | { ok: true }
  | { ok: false; error: string };

export async function submitTwoFactorCodeAction(
  accountId: string,
  code: string,
): Promise<SubmitTwoFactorCodeResult> {
  const id = accountId.trim();
  const digits = code.replace(/\D/g, "");

  if (!id) {
    return { ok: false, error: "Cuenta inválida." };
  }
  if (digits.length < 6 || digits.length > 8) {
    return {
      ok: false,
      error: "El código debe tener entre 6 y 8 dígitos.",
    };
  }

  const account = await prisma.instagramAccount.findUnique({
    where: { id },
    select: { status: true, username: true },
  });

  if (!account) {
    return { ok: false, error: "La cuenta no existe." };
  }
  if (account.status !== "TWO_FACTOR_REQUIRED") {
    return {
      ok: false,
      error: "Esta cuenta no está esperando un código 2FA.",
    };
  }

  const expiresAt = new Date(Date.now() + CODE_TTL_MS);

  await prisma.instagramAccount.update({
    where: { id },
    data: {
      twoFactorCode: digits,
      twoFactorCodeExpiresAt: expiresAt,
      statusReason: "Enviando código 2FA a Instagram…",
    },
  });

  await prisma.instagramAccountLog.create({
    data: {
      instagramAccountId: id,
      event: "two_factor_code_submitted",
      message: "Código 2FA recibido desde la interfaz.",
      level: "INFO",
    },
  });

  triggerInstagramWorker("--2fa", id);

  revalidatePath("/");
  return { ok: true };
}

export type RetryInstagramLoginResult =
  | { ok: true }
  | { ok: false; error: string };

/** Vuelve a PENDING y lanza login completo (útil si 2FA quedó colgado). */
export async function retryInstagramLoginAction(
  accountId: string,
  options?: { resetBrowserProfile?: boolean },
): Promise<RetryInstagramLoginResult> {
  const id = accountId.trim();
  if (!id) {
    return { ok: false, error: "Cuenta inválida." };
  }

  const account = await prisma.instagramAccount.findUnique({
    where: { id },
    select: { status: true },
  });

  if (!account) {
    return { ok: false, error: "La cuenta no existe." };
  }

  if (account.status === "ACTIVE") {
    return { ok: false, error: "La cuenta ya está activa." };
  }

  const now = new Date();

  await prisma.$transaction([
    prisma.instagramLoginJob.updateMany({
      where: {
        instagramAccountId: id,
        status: { in: ["WAITING_TWO_FACTOR", "RUNNING", "QUEUED"] },
      },
      data: {
        status: "CANCELLED",
        completedAt: now,
        errorMessage: "cancelled_retry",
      },
    }),
    prisma.instagramAccount.update({
      where: { id },
      data: {
        status: "PENDING",
        statusReason: "Reintentando inicio de sesión…",
        statusChangedAt: now,
        twoFactorCheckpointUrl: null,
        twoFactorCode: null,
        twoFactorCodeExpiresAt: null,
      },
    }),
    prisma.instagramLoginJob.create({
      data: {
        instagramAccountId: id,
        status: "QUEUED",
      },
    }),
  ]);

  await prisma.instagramAccountLog.create({
    data: {
      instagramAccountId: id,
      event: "login_retry_requested",
      message: "Reintento de login solicitado desde la UI.",
      level: "INFO",
      metadata: options?.resetBrowserProfile
        ? { resetBrowserProfile: true }
        : undefined,
    },
  });

  if (options?.resetBrowserProfile) {
    triggerInstagramWorker("--reset-profile");
  } else {
    triggerInstagramWorker();
  }

  revalidatePath("/");
  return { ok: true };
}
