import { runWorkflowUnfollows } from "@/lib/automation/instagram-unfollow";
import { parseWorkflowConfig } from "@/lib/instagram-workflows";
import { appendAccountLog } from "@/lib/worker/account-logs";
import { buildProxy } from "@/lib/worker/account-session";
import {
  formatUnfollowRateLimitMessage,
  getUnfollowQuota,
} from "@/lib/workflow/unfollow-rate-limit";
import { getWorkflowTargets } from "@/lib/workflow/workflow-targets";
import type { PrismaClient } from "../../../generated/prisma";

const RUNNABLE_STATUSES = new Set(["READY", "PAUSED", "COMPLETED", "FAILED"]);

export type ProcessWorkflowResult =
  | {
      ok: true;
      attempted: number;
      succeeded: number;
      failed: number;
      rateLimited?: boolean;
    }
  | { ok: false; error: string };

export async function processWorkflow(
  prisma: PrismaClient,
  workflowId: string,
): Promise<ProcessWorkflowResult> {
  const workflow = await prisma.instagramWorkflow.findUnique({
    where: { id: workflowId },
    include: {
      instagramAccount: {
        select: {
          id: true,
          username: true,
          status: true,
          instagramPk: true,
          proxy: true,
        },
      },
    },
  });

  if (!workflow) {
    return { ok: false, error: "Workflow no encontrado." };
  }

  if (!RUNNABLE_STATUSES.has(workflow.status)) {
    return {
      ok: false,
      error: `El workflow está en estado ${workflow.status} y no se puede ejecutar.`,
    };
  }

  const account = workflow.instagramAccount;
  if (account.status !== "ACTIVE") {
    return {
      ok: false,
      error: "La cuenta debe estar activa para ejecutar workflows.",
    };
  }

  const otherRunning = await prisma.instagramWorkflow.count({
    where: {
      status: "RUNNING",
      id: { not: workflowId },
    },
  });
  if (otherRunning > 0) {
    return {
      ok: false,
      error: "Hay otro workflow en ejecución. Espera a que termine.",
    };
  }

  const config = parseWorkflowConfig(workflow.config);
  const quota = await getUnfollowQuota(prisma, account.id);

  if (quota.remaining <= 0) {
    const message = formatUnfollowRateLimitMessage(quota);
    console.log(`→ @${account.username}: ${message}`);

    const recentRateLimitLog = await prisma.instagramAccountLog.findFirst({
      where: {
        instagramAccountId: account.id,
        event: "workflow_rate_limited",
        createdAt: { gte: new Date(Date.now() - 30 * 60 * 1000) },
      },
      select: { id: true },
    });

    if (!recentRateLimitLog) {
      await appendAccountLog(
        prisma,
        account.id,
        "workflow_rate_limited",
        `Workflow "${workflow.name}" en espera: ${message}`,
        {
          level: "WARN",
          metadata: {
            workflowId: workflow.id,
            hourlyUsed: quota.hourly.used,
            hourlyLimit: quota.hourly.limit,
            dailyUsed: quota.daily.used,
            dailyLimit: quota.daily.limit,
            limitingFactor: quota.limitingFactor,
          },
        },
      );
    }

    return {
      ok: true,
      attempted: 0,
      succeeded: 0,
      failed: 0,
      rateLimited: true,
    };
  }

  const batchLimit = Math.min(config.maxPerRun, quota.remaining);
  const targets = await getWorkflowTargets({
    workspaceId: account.id,
    type: workflow.type,
    limit: batchLimit,
    skipVerified: config.skipVerified,
  });

  const now = new Date();
  await prisma.instagramWorkflow.update({
    where: { id: workflowId },
    data: {
      status: "RUNNING",
      lastRunAt: now,
    },
  });

  await appendAccountLog(
    prisma,
    account.id,
    "workflow_started",
    `Workflow "${workflow.name}" iniciado (${targets.length} objetivo(s), cupo ${quota.hourly.used}/${quota.hourly.limit}/h, ${quota.daily.used}/${quota.daily.limit}/día).`,
    {
      metadata: {
        workflowId: workflow.id,
        workflowType: workflow.type,
        targetCount: targets.length,
      },
    },
  );

  if (targets.length === 0) {
    await prisma.instagramWorkflow.update({
      where: { id: workflowId },
      data: { status: "COMPLETED" },
    });
    await appendAccountLog(
      prisma,
      account.id,
      "workflow_completed",
      `Workflow "${workflow.name}" completado: sin cuentas pendientes.`,
      { metadata: { workflowId: workflow.id } },
    );
    return { ok: true, attempted: 0, succeeded: 0, failed: 0 };
  }

  console.log(
    `→ workflow "${workflow.name}" (@${account.username}): ${targets.length} unfollow(s)`,
  );

  try {
    const proxy = account.proxy ? buildProxy(account.proxy) : undefined;
    const runResult = await runWorkflowUnfollows({
      accountId: account.id,
      username: account.username,
      targets,
      delayMs: config.delayMs,
      proxy,
    });

    if (runResult.unfollowedUsernames.length > 0) {
      await prisma.instagramRelation.deleteMany({
        where: {
          instagramAccountId: account.id,
          kind: "FOLLOWING",
          username: { in: runResult.unfollowedUsernames },
        },
      });

      const decrement = runResult.succeeded;
      if (decrement > 0) {
        const accountRow = await prisma.instagramAccount.findUnique({
          where: { id: account.id },
          select: { followingCount: true },
        });
        if (
          accountRow?.followingCount != null &&
          accountRow.followingCount > 0
        ) {
          await prisma.instagramAccount.update({
            where: { id: account.id },
            data: {
              followingCount: Math.max(
                0,
                accountRow.followingCount - decrement,
              ),
            },
          });
        }
      }
    }

    const nextStatus =
      runResult.succeeded === 0 && runResult.failed > 0 ? "FAILED" : "READY";

    await prisma.instagramWorkflow.update({
      where: { id: workflowId },
      data: { status: nextStatus },
    });

    await appendAccountLog(
      prisma,
      account.id,
      runResult.failed > 0 && runResult.succeeded === 0
        ? "workflow_failed"
        : "workflow_finished",
      `Workflow "${workflow.name}": ${runResult.succeeded} ok, ${runResult.failed} fallos, ${runResult.skipped} omitidos.`,
      {
        level:
          runResult.failed > 0 && runResult.succeeded === 0 ? "ERROR" : "INFO",
        metadata: {
          workflowId: workflow.id,
          attempted: runResult.attempted,
          succeeded: runResult.succeeded,
          failed: runResult.failed,
          skipped: runResult.skipped,
          errors: runResult.errors.slice(0, 10),
        },
      },
    );

    if (runResult.failed > 0 && runResult.succeeded === 0) {
      return {
        ok: false,
        error: runResult.errors[0] ?? "El workflow falló sin unfollows.",
      };
    }

    return {
      ok: true,
      attempted: runResult.attempted,
      succeeded: runResult.succeeded,
      failed: runResult.failed,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "workflow_error";

    await prisma.instagramWorkflow.update({
      where: { id: workflowId },
      data: { status: "FAILED" },
    });

    await appendAccountLog(
      prisma,
      account.id,
      "workflow_failed",
      `Workflow "${workflow.name}" falló: ${message}`,
      {
        level: "ERROR",
        metadata: { workflowId: workflow.id, error: message },
      },
    );

    console.warn(`[fail] workflow ${workflowId}: ${message}`);
    return { ok: false, error: message };
  }
}
