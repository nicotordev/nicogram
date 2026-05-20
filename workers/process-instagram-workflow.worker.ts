import { PrismaLibSql } from "@prisma/adapter-libsql";
import "dotenv/config";
import { PrismaClient } from "../generated/prisma";
import { processWorkflow } from "../src/lib/worker/process-workflow";
import {
  UNFOLLOW_DAILY_LIMIT,
  UNFOLLOW_HOURLY_LIMIT,
} from "../src/lib/workflow/unfollow-rate-limit";

const url = process.env.DATABASE_URL;
if (!url) {
  throw new Error("DATABASE_URL no está definida");
}

const prisma = new PrismaClient({
  adapter: new PrismaLibSql({ url }),
});

const STALE_WORKFLOW_MS = 15 * 60 * 1000;
const POLL_MS = Math.max(
  5_000,
  Number.parseInt(process.env.WORKFLOW_POLL_MS ?? "60000", 10) || 60_000,
);

type WorkerTask =
  | { type: "recoverStaleWorkflows" }
  | { type: "processPendingQueue" }
  | { type: "processWorkflow"; workflowId: string }
  | { type: "exit" };

const workerQueue: WorkerTask[] = [];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function recoverStaleRunningWorkflows(): Promise<number> {
  const cutoff = new Date(Date.now() - STALE_WORKFLOW_MS);
  const stale = await prisma.instagramWorkflow.findMany({
    where: {
      status: "RUNNING",
      lastRunAt: { lt: cutoff },
    },
    select: { id: true, name: true },
  });

  if (stale.length === 0) return 0;

  await prisma.instagramWorkflow.updateMany({
    where: { id: { in: stale.map((w) => w.id) } },
    data: { status: "FAILED" },
  });

  console.warn(
    `Recuperados ${stale.length} workflow(s) RUNNING obsoletos: ${stale.map((w) => w.name).join(", ")}`,
  );
  return stale.length;
}

async function findNextReadyWorkflowId(): Promise<string | null> {
  const workflow = await prisma.instagramWorkflow.findFirst({
    where: {
      status: "READY",
      instagramAccount: { status: "ACTIVE" },
    },
    orderBy: [{ lastRunAt: "asc" }, { createdAt: "asc" }],
    select: { id: true, name: true },
  });

  if (workflow) {
    console.log(`Workflow detectado: "${workflow.name}" (${workflow.id})`);
  }

  return workflow?.id ?? null;
}

async function processWorkflowById(workflowId: string): Promise<void> {
  const running = await prisma.instagramWorkflow.count({
    where: { status: "RUNNING" },
  });
  if (running > 0) {
    console.warn(
      `Hay ${running} workflow(s) RUNNING activos; espera a que terminen o reinicia tras 15 min.`,
    );
    return;
  }

  const result = await processWorkflow(prisma, workflowId);
  if (result.ok) {
    if (result.rateLimited) {
      console.log(
        `Workflow ${workflowId}: límite de unfollows (${UNFOLLOW_HOURLY_LIMIT}/h, ${UNFOLLOW_DAILY_LIMIT}/día).`,
      );
    } else {
      console.log(
        `Workflow ${workflowId} finalizado: ${result.succeeded}/${result.attempted} unfollow(s).`,
      );
    }
  } else {
    console.warn(`Workflow ${workflowId} error: ${result.error}`);
  }
}

async function processPendingQueue(): Promise<boolean> {
  const workflowId = await findNextReadyWorkflowId();
  if (!workflowId) {
    console.log("No hay workflows READY.");
    return false;
  }

  await processWorkflowById(workflowId);
  return true;
}

async function workerLoop(): Promise<void> {
  let exitRequested = false;

  while (!exitRequested) {
    const nextTask = workerQueue.shift();
    if (!nextTask) {
      exitRequested = true;
      continue;
    }

    switch (nextTask.type) {
      case "recoverStaleWorkflows":
        await recoverStaleRunningWorkflows();
        break;
      case "processPendingQueue":
        await processPendingQueue();
        break;
      case "processWorkflow":
        await processWorkflowById(nextTask.workflowId);
        break;
      case "exit":
        exitRequested = true;
        break;
    }
  }
}

async function runCycle(options: {
  recoverOnly?: boolean;
  workflowId?: string;
}): Promise<void> {
  workerQueue.push({ type: "recoverStaleWorkflows" });

  if (options.workflowId) {
    workerQueue.push({
      type: "processWorkflow",
      workflowId: options.workflowId,
    });
  } else if (!options.recoverOnly) {
    workerQueue.push({ type: "processPendingQueue" });
  }

  workerQueue.push({ type: "exit" });
  await workerLoop();
}

async function runWorkerPattern(): Promise<void> {
  const args = process.argv.slice(2);
  const loopMode = args.includes("--loop");
  const recoverOnly = args.includes("--recover");
  const workflowIdArg = args.find((a) => !a.startsWith("--"));

  if (loopMode) {
    console.log(
      `Workflow worker en loop (poll=${POLL_MS}ms, límites=${UNFOLLOW_HOURLY_LIMIT}/h ${UNFOLLOW_DAILY_LIMIT}/día). Ctrl+C para salir.`,
    );

    while (true) {
      await runCycle({ recoverOnly, workflowId: workflowIdArg });
      await sleep(POLL_MS);
    }
  }

  await runCycle({ recoverOnly, workflowId: workflowIdArg });
  console.log("Workflow worker finalizado.");
}

void runWorkerPattern();
