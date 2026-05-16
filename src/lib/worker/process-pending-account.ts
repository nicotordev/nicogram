import { launchHumanBrowser, resolveHeadless } from "@/lib/automation/browser";
import { humanPause } from "@/lib/automation/human";
import {
  attemptInstagramLogin,
  shouldWaitForManualVerification,
} from "@/lib/automation/instagram-login";
import { createLoginStepHandlerWithPage } from "@/lib/automation/login-steps";
import { decryptCredential } from "@/lib/crypto-password";
import {
  encryptSessionCookies,
  type InstagramSessionCookie,
} from "@/lib/crypto-session";
import { appendAccountLog } from "@/lib/worker/account-logs";
import { mkdir, rm } from "node:fs/promises";
import path from "node:path";
import type { PrismaClient } from "../../../generated/prisma";

type PendingAccount = {
  id: string;
  username: string;
  passwordCipher: string;
  passwordIv: string;
  passwordAuthTag: string;
  proxy: {
    protocol: string;
    host: string;
    port: number;
    username: string | null;
    passwordCipher: string | null;
    passwordIv: string | null;
    passwordAuthTag: string | null;
  } | null;
};

function toSessionCookies(
  cookies: Awaited<
    ReturnType<Awaited<ReturnType<typeof launchHumanBrowser>>["cookies"]>
  >,
): InstagramSessionCookie[] {
  const relevant = new Set([
    "sessionid",
    "csrftoken",
    "ds_user_id",
    "mid",
    "ig_did",
    "rur",
  ]);
  return cookies
    .filter((c) => relevant.has(c.name))
    .map((c) => ({
      name: c.name,
      value: c.value,
      domain: c.domain,
      path: c.path,
      expires: c.expires,
      httpOnly: c.httpOnly,
      secure: c.secure,
      sameSite: c.sameSite as InstagramSessionCookie["sameSite"],
    }));
}

function buildProxy(proxy: NonNullable<PendingAccount["proxy"]>): {
  server: string;
  username?: string;
  password?: string;
} {
  const server = `${proxy.protocol}://${proxy.host}:${proxy.port}`;
  let password: string | undefined;
  if (proxy.passwordCipher && proxy.passwordIv && proxy.passwordAuthTag) {
    password = decryptCredential(
      proxy.passwordCipher,
      proxy.passwordIv,
      proxy.passwordAuthTag,
    );
  }
  return {
    server,
    username: proxy.username ?? undefined,
    password,
  };
}

export async function processPendingAccount(
  prisma: PrismaClient,
  account: PendingAccount,
): Promise<void> {
  let headless = resolveHeadless();
  if (shouldWaitForManualVerification() && headless) {
    console.warn(
      "  2FA manual requiere ventana visible → AUTOMATION_HEADLESS=false",
    );
    headless = false;
  }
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
      const stayPending =
        result.code === "challenge_required" ||
        result.code === "two_factor_required" ||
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

    const encrypted = encryptSessionCookies(sessionCookies);
    const now = new Date();

    await prisma.$transaction([
      prisma.instagramAccountSession.upsert({
        where: { instagramAccountId: account.id },
        create: {
          instagramAccountId: account.id,
          ...encrypted,
          validatedAt: now,
        },
        update: {
          ...encrypted,
          validatedAt: now,
        },
      }),
      prisma.instagramAccount.update({
        where: { id: account.id },
        data: {
          status: "ACTIVE",
          statusReason: null,
          statusChangedAt: now,
          lastLoginAt: now,
        },
      }),
      prisma.instagramLoginJob.update({
        where: { id: job.id },
        data: {
          status: "SUCCEEDED",
          completedAt: now,
          errorMessage: null,
        },
      }),
    ]);

    await appendAccountLog(
      prisma,
      account.id,
      "login_succeeded",
      "Sesión iniciada correctamente.",
      { metadata: { cookieCount: sessionCookies.length } },
    );

    console.log(`[ok] @${account.username} → ACTIVE`);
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
      /* ignore screenshot errors */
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
