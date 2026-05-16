import { launchHumanBrowser, resolveHeadless } from "@/lib/automation/browser";
import { humanPause } from "@/lib/automation/human";
import { attemptInstagramLogin } from "@/lib/automation/instagram-login";
import { createLoginStepHandlerWithPage } from "@/lib/automation/login-steps";
import { decryptCredential } from "@/lib/crypto-password";
import { appendAccountLog } from "@/lib/worker/account-logs";
import {
  buildProxy,
  toSessionCookies,
  type WorkerAccount,
} from "@/lib/worker/account-session";
import {
  finalizeLoginSuccess,
  finalizeTwoFactorRequired,
} from "@/lib/worker/finalize-login";
import { mkdir, rm } from "node:fs/promises";
import path from "node:path";
import type { PrismaClient } from "../../../generated/prisma";

export type { WorkerAccount };

async function finalizeFailure(
  prisma: PrismaClient,
  accountId: string,
  jobId: string,
  opts: {
    accountStatus: "PENDING" | "BLOCKED";
    statusReason: string;
    jobError: string;
    logEvent: string;
    logMessage: string;
    logLevel: "WARN" | "ERROR";
    metadata?: Record<string, string>;
  },
): Promise<void> {
  const now = new Date();
  await prisma.$transaction([
    prisma.instagramAccount.update({
      where: { id: accountId },
      data: {
        status: opts.accountStatus,
        statusReason: opts.statusReason,
        statusChangedAt: now,
      },
    }),
    prisma.instagramLoginJob.update({
      where: { id: jobId },
      data: {
        status: "FAILED",
        completedAt: now,
        errorMessage: opts.jobError,
      },
    }),
  ]);
  await appendAccountLog(prisma, accountId, opts.logEvent, opts.logMessage, {
    level: opts.logLevel,
    metadata: opts.metadata,
  });
  console.warn(`[fail] cuenta ${accountId}: ${opts.statusReason}`);
}

export async function processPendingAccount(
  prisma: PrismaClient,
  account: WorkerAccount,
): Promise<void> {
  const headless = resolveHeadless();
  const profileDir = path.join(
    process.cwd(),
    ".automation-profiles",
    account.id,
  );
  const debugDir = path.join(process.cwd(), ".automation-profiles", "debug");

  const previousAttempts = await prisma.instagramLoginJob.count({
    where: { instagramAccountId: account.id },
  });

  const job = await prisma.instagramLoginJob.create({
    data: {
      instagramAccountId: account.id,
      status: "RUNNING",
      attempt: previousAttempts + 1,
      startedAt: new Date(),
    },
  });

  await appendAccountLog(
    prisma,
    account.id,
    "login_started",
    `Intento de login #${job.attempt} iniciado.`,
  );

  let password: string;
  try {
    password = decryptCredential(
      account.passwordCipher,
      account.passwordIv,
      account.passwordAuthTag,
    );
  } catch {
    await finalizeFailure(prisma, account.id, job.id, {
      accountStatus: "BLOCKED",
      statusReason: "No se pudo descifrar la contraseña almacenada.",
      jobError: "decrypt_password_failed",
      logEvent: "login_failed",
      logMessage: "Error al descifrar credenciales.",
      logLevel: "ERROR",
    });
    return;
  }

  if (process.env.AUTOMATION_RESET_PROFILE === "true") {
    await rm(profileDir, { recursive: true, force: true });
    console.log(`  perfil reiniciado: ${profileDir}`);
  }

  console.log(
    `  navegador: ${headless ? "headless" : "headed"} · perfil ${profileDir}`,
  );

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
    const result = await attemptInstagramLogin(
      page,
      account.username,
      password,
      { steps },
    );

    if (!result.ok) {
      if (result.code === "two_factor_required") {
        await steps.screenshot("two-factor-pending-ui");
        await finalizeTwoFactorRequired(
          prisma,
          account.id,
          job.id,
          result.checkpointUrl ?? page.url(),
          account.username,
        );
        return;
      }

      const stayPending =
        result.code === "challenge_required" ||
        result.code === "timeout" ||
        result.code === "login_form_not_found";

      if (result.code === "login_form_not_found") {
        await steps.screenshot(`fail-${result.code}`);
        console.warn(
          "  tip: AUTOMATION_RESET_PROFILE=true bun run worker:instagram",
        );
      } else {
        await steps.screenshot(`fail-${result.code}`);
      }
      await finalizeFailure(prisma, account.id, job.id, {
        accountStatus: stayPending ? "PENDING" : "BLOCKED",
        statusReason: result.message,
        jobError: result.code,
        logEvent: "login_failed",
        logMessage: result.message,
        logLevel: result.code === "invalid_credentials" ? "WARN" : "ERROR",
        metadata: { code: result.code },
      });
      return;
    }

    const sessionCookies = toSessionCookies(result.cookies);
    if (!sessionCookies.some((c) => c.name === "sessionid")) {
      await finalizeFailure(prisma, account.id, job.id, {
        accountStatus: "PENDING",
        statusReason: "Login aparente sin cookie sessionid.",
        jobError: "missing_sessionid",
        logEvent: "login_failed",
        logMessage: "No se obtuvo sessionid tras el login.",
        logLevel: "ERROR",
      });
      return;
    }

    await finalizeLoginSuccess(
      prisma,
      account.id,
      job.id,
      sessionCookies,
      account.username,
    );
  } catch (e) {
    const message =
      e instanceof Error ? e.message : "Error desconocido en el navegador.";
    try {
      const pages = context.pages();
      if (pages[0]) {
        await mkdir(debugDir, { recursive: true });
        const shot = path.join(debugDir, `${account.id}-${Date.now()}.png`);
        await pages[0].screenshot({ path: shot, fullPage: true });
        console.warn(`  captura: ${shot}`);
      }
    } catch {
      /* ignore */
    }
    await finalizeFailure(prisma, account.id, job.id, {
      accountStatus: "PENDING",
      statusReason: message,
      jobError: "browser_error",
      logEvent: "login_failed",
      logMessage: message,
      logLevel: "ERROR",
    });
  } finally {
    await humanPause(300, 600);
    await context.close();
  }
}
