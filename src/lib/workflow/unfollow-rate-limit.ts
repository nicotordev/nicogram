import type { PrismaClient } from "../../../generated/prisma";

/**
 * Límites orientativos de unfollow en Instagram (cuentas establecidas):
 * - ~60 unfollows/hora (Sociosight, Path Social)
 * - ~150–200 unfollows/día (Sociosight, FeedFlux)
 *
 * Nota: 200 suele citarse como límite DIARIO, no por hora. Cuentas nuevas
 * deben ir más bajo (20–40/día, ~15–20/h). Configurable vía env.
 */
export const UNFOLLOW_HOURLY_LIMIT = Math.max(
  1,
  Number.parseInt(process.env.WORKFLOW_UNFOLLOW_HOURLY_LIMIT ?? "60", 10) || 60,
);

export const UNFOLLOW_DAILY_LIMIT = Math.max(
  1,
  Number.parseInt(process.env.WORKFLOW_UNFOLLOW_DAILY_LIMIT ?? "200", 10) ||
    200,
);

export const UNFOLLOW_HOUR_MS = 60 * 60 * 1000;
export const UNFOLLOW_DAY_MS = 24 * 60 * 60 * 1000;

type UnfollowWindowUsage = {
  used: number;
  limit: number;
  remaining: number;
  resetsAt: Date | null;
};

export type UnfollowQuota = {
  hourly: UnfollowWindowUsage;
  daily: UnfollowWindowUsage;
  /** Mínimo entre cupo horario y diario. */
  remaining: number;
  limitingFactor: "hourly" | "daily" | null;
};

function succeededFromMetadata(metadata: unknown): number {
  if (!metadata || typeof metadata !== "object") return 0;
  const succeeded = (metadata as { succeeded?: unknown }).succeeded;
  return typeof succeeded === "number" && succeeded > 0
    ? Math.floor(succeeded)
    : 0;
}

async function countUnfollowsSince(
  prisma: PrismaClient,
  accountId: string,
  since: Date,
): Promise<{ used: number; oldestAt: Date | null }> {
  const logs = await prisma.instagramAccountLog.findMany({
    where: {
      instagramAccountId: accountId,
      event: "workflow_finished",
      createdAt: { gte: since },
    },
    orderBy: { createdAt: "asc" },
    select: { createdAt: true, metadata: true },
  });

  let used = 0;
  for (const log of logs) {
    used += succeededFromMetadata(log.metadata);
  }

  return { used, oldestAt: logs[0]?.createdAt ?? null };
}

function buildWindowUsage(
  used: number,
  limit: number,
  oldestAt: Date | null,
  windowMs: number,
): UnfollowWindowUsage {
  const remaining = Math.max(0, limit - used);
  const resetsAt = oldestAt ? new Date(oldestAt.getTime() + windowMs) : null;
  return { used, limit, remaining, resetsAt };
}

export async function getUnfollowHourlyUsage(
  prisma: PrismaClient,
  accountId: string,
): Promise<UnfollowWindowUsage> {
  const since = new Date(Date.now() - UNFOLLOW_HOUR_MS);
  const { used, oldestAt } = await countUnfollowsSince(
    prisma,
    accountId,
    since,
  );
  return buildWindowUsage(
    used,
    UNFOLLOW_HOURLY_LIMIT,
    oldestAt,
    UNFOLLOW_HOUR_MS,
  );
}

export async function getUnfollowDailyUsage(
  prisma: PrismaClient,
  accountId: string,
): Promise<UnfollowWindowUsage> {
  const since = new Date(Date.now() - UNFOLLOW_DAY_MS);
  const { used, oldestAt } = await countUnfollowsSince(
    prisma,
    accountId,
    since,
  );
  return buildWindowUsage(
    used,
    UNFOLLOW_DAILY_LIMIT,
    oldestAt,
    UNFOLLOW_DAY_MS,
  );
}

export async function getUnfollowQuota(
  prisma: PrismaClient,
  accountId: string,
): Promise<UnfollowQuota> {
  const [hourly, daily] = await Promise.all([
    getUnfollowHourlyUsage(prisma, accountId),
    getUnfollowDailyUsage(prisma, accountId),
  ]);

  const remaining = Math.min(hourly.remaining, daily.remaining);
  let limitingFactor: UnfollowQuota["limitingFactor"] = null;
  if (remaining <= 0) {
    limitingFactor = hourly.remaining <= daily.remaining ? "hourly" : "daily";
  } else if (hourly.remaining <= daily.remaining) {
    limitingFactor = "hourly";
  } else {
    limitingFactor = "daily";
  }

  return { hourly, daily, remaining, limitingFactor };
}

export async function getRemainingHourlyUnfollowQuota(
  prisma: PrismaClient,
  accountId: string,
): Promise<number> {
  const quota = await getUnfollowQuota(prisma, accountId);
  return quota.remaining;
}

export function formatUnfollowRateLimitMessage(quota: UnfollowQuota): string {
  if (quota.remaining > 0) {
    return `${quota.remaining} unfollow(s) disponibles (${quota.hourly.used}/${quota.hourly.limit} esta hora, ${quota.daily.used}/${quota.daily.limit} hoy).`;
  }

  if (quota.limitingFactor === "daily") {
    const reset = quota.daily.resetsAt;
    if (reset) {
      return `Límite diario alcanzado (${quota.daily.limit}/día). Próximo cupo ~${reset.toLocaleString("es", { dateStyle: "short", timeStyle: "short" })}.`;
    }
    return `Límite diario alcanzado (${quota.daily.limit}/día).`;
  }

  const reset = quota.hourly.resetsAt;
  if (reset) {
    return `Límite horario alcanzado (${quota.hourly.limit}/h). Próximo cupo ~${reset.toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })}.`;
  }
  return `Límite horario alcanzado (${quota.hourly.limit}/h).`;
}
