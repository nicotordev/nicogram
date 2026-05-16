import { launchHumanBrowser, resolveHeadless } from "@/lib/automation/browser";
import { humanPause } from "@/lib/automation/human";
import { attemptInstagramLogin } from "@/lib/automation/instagram-login";
import { submitInstagramTwoFactor } from "@/lib/automation/instagram-two-factor";
import { createLoginStepHandlerWithPage } from "@/lib/automation/login-steps";
import { decryptCredential } from "@/lib/crypto-password";
import { appendAccountLog } from "@/lib/worker/account-logs";
import {
  buildProxy,
  toSessionCookies,
  type WorkerAccount,
} from "@/lib/worker/account-session";
import { finalizeLoginSuccess } from "@/lib/worker/finalize-login";
import { mkdir, rm } from "node:fs/promises";
import path from "node:path";
import type { PrismaClient } from "../../../generated/prisma";

type TwoFactorAccount = WorkerAccount & {
  twoFactorCode: string;
  twoFactorCheckpointUrl: string | null;
};

export async function processTwoFactorAccount(
  prisma: PrismaClient,
  account: TwoFactorAccount,
): Promise<void> {
  const headless = resolveHeadless();
  const profileDir = path.join(
    process.cwd(),
    ".automation-profiles",
    account.id,
  );
  const debugDir = path.join(process.cwd(), ".automation-profiles", "debug");

  const job = await prisma.instagramLoginJob.findFirst({
    where: {
      instagramAccountId: account.id,
      status: { in: ["WAITING_TWO_FACTOR", "QUEUED"] },
    },
    orderBy: { createdAt: "desc" },
  });

  if (!job) {
    const created = await prisma.instagramLoginJob.create({
      data: {
        instagramAccountId: account.id,
        status: "RUNNING",
        startedAt: new Date(),
      },
    });
    await runTwoFactorAttempt(
      prisma,
      account,
      created.id,
      profileDir,
      debugDir,
      headless,
    );
    return;
  }

  await prisma.instagramLoginJob.update({
    where: { id: job.id },
    data: { status: "RUNNING", startedAt: new Date() },
  });

  await runTwoFactorAttempt(
    prisma,
    account,
    job.id,
    profileDir,
    debugDir,
    headless,
  );
}

async function runTwoFactorAttempt(
  prisma: PrismaClient,
  account: TwoFactorAccount,
  jobId: string,
  profileDir: string,
  debugDir: string,
  headless: boolean,
): Promise<void> {
  await appendAccountLog(
    prisma,
    account.id,
    "two_factor_submit_started",
    "Re-login + envío de código 2FA.",
  );

  console.log(`  2FA → @${account.username} (${account.id})`);

  if (process.env.AUTOMATION_RESET_PROFILE === "true") {
    await rm(profileDir, { recursive: true, force: true });
    console.log(`  perfil reiniciado: ${profileDir}`);
  }

  let password: string;
  try {
    password = decryptCredential(
      account.passwordCipher,
      account.passwordIv,
      account.passwordAuthTag,
    );
  } catch {
    await markTwoFactorFailed(
      prisma,
      account,
      jobId,
      "No se pudo descifrar la contraseña.",
      "decrypt_password_failed",
    );
    return;
  }

  const context = await launchHumanBrowser({
    userDataDir: profileDir,
    headless,
    proxy: account.proxy ? buildProxy(account.proxy) : undefined,
  });

  try {
    const page = context.pages()[0] ?? (await context.newPage());
    page.setDefaultTimeout(60_000);
    const steps = createLoginStepHandlerWithPage(
      page,
      account.username,
      debugDir,
    );

    // Login de nuevo hasta 2FA y envío del código en el mismo contexto.
    let result = await attemptInstagramLogin(page, account.username, password, {
      steps,
      twoFactorCode: account.twoFactorCode,
    });

    if (
      !result.ok &&
      result.code === "two_factor_required" &&
      result.checkpointUrl
    ) {
      steps.log("2fa_fallback", "Segundo intento en checkpoint guardado");
      result = await submitInstagramTwoFactor(
        page,
        account.twoFactorCode,
        result.checkpointUrl,
        steps,
      );
    }

    if (!result.ok) {
      await markTwoFactorFailed(
        prisma,
        account,
        jobId,
        result.message,
        result.code,
      );
      return;
    }

    const sessionCookies = toSessionCookies(result.cookies);
    if (!sessionCookies.some((c) => c.name === "sessionid")) {
      throw new Error("Sin sessionid tras 2FA.");
    }

    await prisma.instagramAccount.update({
      where: { id: account.id },
      data: {
        twoFactorCode: null,
        twoFactorCodeExpiresAt: null,
      },
    });

    await finalizeLoginSuccess(
      prisma,
      account.id,
      jobId,
      sessionCookies,
      account.username,
    );
  } catch (e) {
    const message =
      e instanceof Error ? e.message : "Error al enviar código 2FA.";
    try {
      const pages = context.pages();
      if (pages[0]) {
        await mkdir(debugDir, { recursive: true });
        const shot = path.join(debugDir, `${account.id}-2fa-${Date.now()}.png`);
        await pages[0].screenshot({ path: shot, fullPage: true });
        console.warn(`  captura: ${shot}`);
      }
    } catch {
      /* ignore */
    }
    await markTwoFactorFailed(prisma, account, jobId, message, "browser_error");
  } finally {
    await humanPause(300, 600);
    await context.close();
  }
}

async function markTwoFactorFailed(
  prisma: PrismaClient,
  account: TwoFactorAccount,
  jobId: string,
  message: string,
  code: string,
): Promise<void> {
  const now = new Date();
  await prisma.$transaction([
    prisma.instagramAccount.update({
      where: { id: account.id },
      data: {
        status: "TWO_FACTOR_REQUIRED",
        statusReason: message,
        statusChangedAt: now,
      },
    }),
    prisma.instagramLoginJob.update({
      where: { id: jobId },
      data: {
        status: "WAITING_TWO_FACTOR",
        errorMessage: code,
      },
    }),
  ]);
  await appendAccountLog(prisma, account.id, "two_factor_failed", message, {
    level: "WARN",
    metadata: { code },
  });
  console.warn(`[fail 2fa] @${account.username}: ${message}`);
}
