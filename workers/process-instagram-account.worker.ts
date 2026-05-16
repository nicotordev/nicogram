import "dotenv/config";
import { PrismaLibSql } from "@prisma/adapter-libsql";
import { PrismaClient } from "../generated/prisma";
import { resolveHeadless } from "../src/lib/automation/browser";
import { processPendingAccount } from "../src/lib/worker/process-pending-account";
import { processTwoFactorAccount } from "../src/lib/worker/process-two-factor-account";

const url = process.env.DATABASE_URL;
if (!url) {
  throw new Error("DATABASE_URL no está definida");
}

const prisma = new PrismaClient({
  adapter: new PrismaLibSql({ url }),
});

const limit = Math.max(
  1,
  Number.parseInt(process.env.WORKER_ACCOUNT_LIMIT ?? "10", 10) || 10,
);

const STALE_JOB_MS = 15 * 60 * 1000;

const accountSelect = {
  id: true,
  username: true,
  passwordCipher: true,
  passwordIv: true,
  passwordAuthTag: true,
  proxy: true,
  twoFactorCode: true,
  twoFactorCheckpointUrl: true,
  twoFactorCodeExpiresAt: true,
} as const;

// --- Worker Pattern ---

type WorkerTask =
  | { type: "recoverStaleJobs" }
  | { type: "processPendingQueue" }
  | { type: "processTwoFactorQueue"; accountIdFilter?: string }
  | { type: "cleanupTwoFactorCodes" }
  | { type: "exit" };

// Message channel for queueing tasks
const workerQueue: WorkerTask[] = [];

// Utility for async worker "sleep"
function delay(ms: number) {
  return new Promise((res) => setTimeout(res, ms));
}

async function recoverStaleRunningJobs(): Promise<number> {
  const cutoff = new Date(Date.now() - STALE_JOB_MS);
  const stale = await prisma.instagramLoginJob.findMany({
    where: {
      status: "RUNNING",
      startedAt: { lt: cutoff },
    },
    select: { id: true },
  });
  if (stale.length === 0) return 0;

  await prisma.instagramLoginJob.updateMany({
    where: { id: { in: stale.map((j) => j.id) } },
    data: {
      status: "FAILED",
      completedAt: new Date(),
      errorMessage: "stale_running_job",
    },
  });
  console.warn(`Recuperados ${stale.length} job(s) RUNNING obsoletos.`);
  return stale.length;
}

async function processTwoFactorQueue(accountIdFilter?: string): Promise<void> {
  const now = new Date();
  const accounts = await prisma.instagramAccount.findMany({
    where: {
      status: "TWO_FACTOR_REQUIRED",
      twoFactorCode: { not: null },
      twoFactorCodeExpiresAt: { gt: now },
      ...(accountIdFilter ? { id: accountIdFilter } : {}),
    },
    take: limit,
    select: accountSelect,
  });

  if (accounts.length === 0) {
    console.log("No hay códigos 2FA pendientes de enviar.");
    return;
  }

  console.log(`Enviando 2FA para ${accounts.length} cuenta(s)…`);
  for (const account of accounts) {
    if (!account.twoFactorCode) continue;
    await processTwoFactorAccount(prisma, {
      ...account,
      twoFactorCode: account.twoFactorCode,
    });
  }
}

async function processPendingQueue(): Promise<void> {
  const running = await prisma.instagramLoginJob.count({
    where: { status: "RUNNING" },
  });
  if (running > 0) {
    console.warn(
      `Hay ${running} job(s) RUNNING activos; espera a que terminen o reinicia tras 15 min.`,
    );
    return;
  }

  const pending = await prisma.instagramAccount.findMany({
    where: { status: "PENDING" },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    take: limit,
    select: accountSelect,
  });

  if (pending.length === 0) {
    console.log("No hay cuentas PENDING.");
    return;
  }

  console.log(
    `Procesando ${pending.length} cuenta(s) PENDING (headless=${resolveHeadless()})…`,
  );

  for (const account of pending) {
    console.log(`→ @${account.username} (${account.id})`);
    await processPendingAccount(prisma, account);
  }
}

async function cleanupTwoFactorCodes() {
  await prisma.instagramAccount.updateMany({
    where: {
      twoFactorCodeExpiresAt: { lt: new Date() },
    },
    data: {
      twoFactorCode: null,
      twoFactorCodeExpiresAt: null,
    },
  });
}

async function workerLoop(): Promise<void> {
  let exitRequested = false;

  while (!exitRequested) {
    const nextTask = workerQueue.shift();
    if (!nextTask) {
      // No immediate tasks left, exit after loop
      exitRequested = true;
      continue;
    }

    switch (nextTask.type) {
      case "recoverStaleJobs":
        await recoverStaleRunningJobs();
        break;
      case "processPendingQueue":
        await processPendingQueue();
        break;
      case "processTwoFactorQueue":
        await processTwoFactorQueue(nextTask.accountIdFilter);
        break;
      case "cleanupTwoFactorCodes":
        await cleanupTwoFactorCodes();
        break;
      case "exit":
        exitRequested = true;
        break;
    }
  }
}

// Entrypoint for standalone worker invocation (CLI-compatible)
async function runWorkerPattern(): Promise<void> {
  // Parse CLI args for controlling queue/tasks
  const args = process.argv.slice(2);
  const twoFactorOnly = args.includes("--2fa");
  const accountIdArg = args.find((a) => !a.startsWith("--"));

  // Enqueue the workflow for the current invocation
  workerQueue.push({ type: "recoverStaleJobs" });

  if (twoFactorOnly) {
    workerQueue.push({
      type: "processTwoFactorQueue",
      accountIdFilter: accountIdArg,
    });
  } else {
    workerQueue.push({ type: "processPendingQueue" });
    workerQueue.push({ type: "processTwoFactorQueue" });
  }

  workerQueue.push({ type: "cleanupTwoFactorCodes" });
  workerQueue.push({ type: "exit" });

  await workerLoop();

  console.log("Worker finalizado.");
}

void runWorkerPattern();
