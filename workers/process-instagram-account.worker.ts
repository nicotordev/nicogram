import { PrismaLibSql } from "@prisma/adapter-libsql";
import "dotenv/config";
import { PrismaClient } from "../generated/prisma";
import { resolveHeadless } from "../src/lib/automation/browser";
import { processPendingAccount } from "../src/lib/worker/process-pending-account";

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

async function main(): Promise<void> {
  await recoverStaleRunningJobs();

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
    select: {
      id: true,
      username: true,
      passwordCipher: true,
      passwordIv: true,
      passwordAuthTag: true,
      proxy: true,
    },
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

  console.log("Worker finalizado.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
