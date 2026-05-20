import { prisma } from "@/lib/prisma";
import type { InstagramWorkflowType } from "../../../generated/prisma";

export type WorkflowTarget = {
  id: string;
  instagramPk: string;
  username: string;
  isVerified: boolean;
};

type TargetOptions = {
  workspaceId: string;
  type: InstagramWorkflowType;
  limit: number;
  skipVerified: boolean;
};

type TargetRow = {
  id: string;
  instagramPk: string;
  username: string;
  isVerified: number | boolean;
};

function mapTargetRow(row: TargetRow): WorkflowTarget {
  return {
    id: row.id,
    instagramPk: row.instagramPk,
    username: row.username,
    isVerified: Boolean(row.isVerified),
  };
}

async function listRockstarTargets(
  workspaceId: string,
  limit: number,
  skipVerified: boolean,
): Promise<WorkflowTarget[]> {
  if (skipVerified) {
    const rows = await prisma.$queryRaw<TargetRow[]>`
      SELECT g.id, g.instagramPk, g.username, g.isVerified
      FROM InstagramRelation g
      LEFT JOIN InstagramRelation f
        ON f.instagramAccountId = g.instagramAccountId
        AND f.kind = 'FOLLOWER'
        AND f.username = g.username
      WHERE g.instagramAccountId = ${workspaceId}
        AND g.kind = 'FOLLOWING'
        AND g.whitelisted = 0
        AND g.isVerified = 0
        AND f.id IS NULL
      ORDER BY g.username ASC
      LIMIT ${limit}
    `;
    return rows.map(mapTargetRow);
  }

  const rows = await prisma.$queryRaw<TargetRow[]>`
    SELECT g.id, g.instagramPk, g.username, g.isVerified
    FROM InstagramRelation g
    LEFT JOIN InstagramRelation f
      ON f.instagramAccountId = g.instagramAccountId
      AND f.kind = 'FOLLOWER'
      AND f.username = g.username
    WHERE g.instagramAccountId = ${workspaceId}
      AND g.kind = 'FOLLOWING'
      AND g.whitelisted = 0
      AND f.id IS NULL
    ORDER BY g.username ASC
    LIMIT ${limit}
  `;
  return rows.map(mapTargetRow);
}

async function listFollowingTargets(
  workspaceId: string,
  limit: number,
  skipVerified: boolean,
): Promise<WorkflowTarget[]> {
  const rows = await prisma.instagramRelation.findMany({
    where: {
      instagramAccountId: workspaceId,
      kind: "FOLLOWING",
      whitelisted: false,
      ...(skipVerified ? { isVerified: false } : {}),
    },
    orderBy: { username: "asc" },
    take: limit,
    select: {
      id: true,
      instagramPk: true,
      username: true,
      isVerified: true,
    },
  });

  return rows.map((row) => ({
    id: row.id,
    instagramPk: row.instagramPk,
    username: row.username,
    isVerified: row.isVerified,
  }));
}

export async function getWorkflowTargets(
  options: TargetOptions,
): Promise<WorkflowTarget[]> {
  const limit = Math.max(1, Math.min(500, options.limit));

  switch (options.type) {
    case "UNFOLLOW_ROCKSTARS":
      return listRockstarTargets(
        options.workspaceId,
        limit,
        options.skipVerified,
      );
    case "UNFOLLOW_FOLLOWING_BATCH":
      return listFollowingTargets(
        options.workspaceId,
        limit,
        options.skipVerified,
      );
    default:
      return [];
  }
}
