import type { RelationListTab } from "@/lib/instagram-relations";
import { prisma } from "@/lib/prisma";
import { cache } from "react";
import type { InstagramRelationKind } from "../../generated/prisma";
import { Prisma } from "../../generated/prisma";

export const RELATIONS_PAGE_SIZE = 48;

export type WorkspaceRelationUser = {
  id: string;
  instagramPk: string;
  username: string;
  fullName: string | null;
  imageURL: string | null;
  isVerified: boolean;
  isPrivate: boolean;
};

export type WorkspaceRelationsSummary = {
  id: string;
  username: string;
  displayName: string | null;
  imageURL: string | null;
  status: string;
  followersCount: number | null;
  followingCount: number | null;
  lastRelationsSyncedAt: Date | null;
  counts: {
    followers: number;
    following: number;
    fans: number;
    rockstars: number;
  };
};

export type WorkspaceRelationListPage = {
  users: WorkspaceRelationUser[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  search: string;
};

type RelationRow = {
  id: string;
  instagramPk: string;
  username: string;
  fullName: string | null;
  imageURL: string | null;
  isVerified: number | boolean;
  isPrivate: number | boolean;
};

function mapRow(row: RelationRow): WorkspaceRelationUser {
  return {
    id: row.id,
    instagramPk: row.instagramPk,
    username: row.username,
    fullName: row.fullName,
    imageURL: row.imageURL,
    isVerified: Boolean(row.isVerified),
    isPrivate: Boolean(row.isPrivate),
  };
}

function parsePage(page: number | undefined): number {
  if (!page || !Number.isFinite(page) || page < 1) return 1;
  return Math.floor(page);
}

function searchFilter(search: string) {
  const q = search.trim();
  if (!q) return undefined;
  return q;
}

async function countFans(workspaceId: string, search = ""): Promise<number> {
  const q = searchFilter(search);
  if (q) {
    const pattern = `%${q}%`;
    const rows = await prisma.$queryRaw<[{ count: bigint }]>`
      SELECT COUNT(*) AS count
      FROM InstagramRelation f
      WHERE f.instagramAccountId = ${workspaceId}
        AND f.kind = 'FOLLOWER'
        AND NOT EXISTS (
          SELECT 1 FROM InstagramRelation g
          WHERE g.instagramAccountId = f.instagramAccountId
            AND g.kind = 'FOLLOWING'
            AND lower(g.username) = lower(f.username)
        )
        AND (
          lower(f.username) LIKE lower(${pattern})
          OR lower(COALESCE(f.fullName, '')) LIKE lower(${pattern})
        )
    `;
    return Number(rows[0]?.count ?? 0);
  }

  const rows = await prisma.$queryRaw<[{ count: bigint }]>`
    SELECT COUNT(*) AS count
    FROM InstagramRelation f
    WHERE f.instagramAccountId = ${workspaceId}
      AND f.kind = 'FOLLOWER'
      AND NOT EXISTS (
        SELECT 1 FROM InstagramRelation g
        WHERE g.instagramAccountId = f.instagramAccountId
          AND g.kind = 'FOLLOWING'
          AND lower(g.username) = lower(f.username)
      )
  `;
  return Number(rows[0]?.count ?? 0);
}

async function countRockstars(
  workspaceId: string,
  search = "",
): Promise<number> {
  const q = searchFilter(search);
  if (q) {
    const pattern = `%${q}%`;
    const rows = await prisma.$queryRaw<[{ count: bigint }]>`
      SELECT COUNT(*) AS count
      FROM InstagramRelation g
      WHERE g.instagramAccountId = ${workspaceId}
        AND g.kind = 'FOLLOWING'
        AND NOT EXISTS (
          SELECT 1 FROM InstagramRelation f
          WHERE f.instagramAccountId = g.instagramAccountId
            AND f.kind = 'FOLLOWER'
            AND lower(f.username) = lower(g.username)
        )
        AND (
          lower(g.username) LIKE lower(${pattern})
          OR lower(COALESCE(g.fullName, '')) LIKE lower(${pattern})
        )
    `;
    return Number(rows[0]?.count ?? 0);
  }

  const rows = await prisma.$queryRaw<[{ count: bigint }]>`
    SELECT COUNT(*) AS count
    FROM InstagramRelation g
    WHERE g.instagramAccountId = ${workspaceId}
      AND g.kind = 'FOLLOWING'
      AND NOT EXISTS (
        SELECT 1 FROM InstagramRelation f
        WHERE f.instagramAccountId = g.instagramAccountId
          AND f.kind = 'FOLLOWER'
          AND lower(f.username) = lower(g.username)
      )
  `;
  return Number(rows[0]?.count ?? 0);
}

async function listFansPage(
  workspaceId: string,
  offset: number,
  limit: number,
  search: string,
): Promise<RelationRow[]> {
  const q = searchFilter(search);
  if (q) {
    const pattern = `%${q}%`;
    return prisma.$queryRaw<RelationRow[]>`
      SELECT f.id, f.instagramPk, f.username, f.fullName, f.imageURL, f.isVerified, f.isPrivate
      FROM InstagramRelation f
      WHERE f.instagramAccountId = ${workspaceId}
        AND f.kind = 'FOLLOWER'
        AND NOT EXISTS (
          SELECT 1 FROM InstagramRelation g
          WHERE g.instagramAccountId = f.instagramAccountId
            AND g.kind = 'FOLLOWING'
            AND lower(g.username) = lower(f.username)
        )
        AND (lower(f.username) LIKE lower(${pattern}) OR lower(COALESCE(f.fullName, '')) LIKE lower(${pattern}))
      ORDER BY f.username ASC
      LIMIT ${limit} OFFSET ${offset}
    `;
  }

  return prisma.$queryRaw<RelationRow[]>`
    SELECT f.id, f.instagramPk, f.username, f.fullName, f.imageURL, f.isVerified, f.isPrivate
    FROM InstagramRelation f
    WHERE f.instagramAccountId = ${workspaceId}
      AND f.kind = 'FOLLOWER'
      AND NOT EXISTS (
        SELECT 1 FROM InstagramRelation g
        WHERE g.instagramAccountId = f.instagramAccountId
          AND g.kind = 'FOLLOWING'
          AND lower(g.username) = lower(f.username)
      )
    ORDER BY f.username ASC
    LIMIT ${limit} OFFSET ${offset}
  `;
}

async function listRockstarsPage(
  workspaceId: string,
  offset: number,
  limit: number,
  search: string,
): Promise<RelationRow[]> {
  const q = searchFilter(search);
  if (q) {
    const pattern = `%${q}%`;
    return prisma.$queryRaw<RelationRow[]>`
      SELECT g.id, g.instagramPk, g.username, g.fullName, g.imageURL, g.isVerified, g.isPrivate
      FROM InstagramRelation g
      WHERE g.instagramAccountId = ${workspaceId}
        AND g.kind = 'FOLLOWING'
        AND NOT EXISTS (
          SELECT 1 FROM InstagramRelation f
          WHERE f.instagramAccountId = g.instagramAccountId
            AND f.kind = 'FOLLOWER'
            AND lower(f.username) = lower(g.username)
        )
        AND (lower(g.username) LIKE lower(${pattern}) OR lower(COALESCE(g.fullName, '')) LIKE lower(${pattern}))
      ORDER BY g.username ASC
      LIMIT ${limit} OFFSET ${offset}
    `;
  }

  return prisma.$queryRaw<RelationRow[]>`
    SELECT g.id, g.instagramPk, g.username, g.fullName, g.imageURL, g.isVerified, g.isPrivate
    FROM InstagramRelation g
    WHERE g.instagramAccountId = ${workspaceId}
      AND g.kind = 'FOLLOWING'
      AND NOT EXISTS (
        SELECT 1 FROM InstagramRelation f
        WHERE f.instagramAccountId = g.instagramAccountId
          AND f.kind = 'FOLLOWER'
          AND lower(f.username) = lower(g.username)
      )
    ORDER BY g.username ASC
    LIMIT ${limit} OFFSET ${offset}
  `;
}

export const getWorkspaceRelationsSummary = cache(
  async (workspaceId: string): Promise<WorkspaceRelationsSummary | null> => {
    const account = await prisma.instagramAccount.findUnique({
      where: { id: workspaceId },
      select: {
        id: true,
        username: true,
        displayName: true,
        imageURL: true,
        status: true,
        followersCount: true,
        followingCount: true,
        lastRelationsSyncedAt: true,
      },
    });
    if (!account) return null;

    const grouped = await prisma.instagramRelation.groupBy({
      by: ["kind"],
      where: { instagramAccountId: workspaceId },
      _count: { _all: true },
    });

    const followers =
      grouped.find((g) => g.kind === "FOLLOWER")?._count._all ?? 0;
    const following =
      grouped.find((g) => g.kind === "FOLLOWING")?._count._all ?? 0;

    const [fans, rockstars] = await Promise.all([
      countFans(workspaceId),
      countRockstars(workspaceId),
    ]);

    return {
      ...account,
      counts: { followers, following, fans, rockstars },
    };
  },
);

export async function getWorkspaceRelationListPage(
  workspaceId: string,
  tab: RelationListTab,
  options?: {
    page?: number;
    pageSize?: number;
    search?: string;
  },
): Promise<WorkspaceRelationListPage> {
  const page = parsePage(options?.page);
  const pageSize = options?.pageSize ?? RELATIONS_PAGE_SIZE;
  const search = options?.search?.trim() ?? "";
  const offset = (page - 1) * pageSize;

  const account = await prisma.instagramAccount.findUnique({
    where: { id: workspaceId },
    select: { id: true },
  });
  if (!account) {
    return {
      users: [],
      total: 0,
      page: 1,
      pageSize,
      totalPages: 0,
      search,
    };
  }

  if (tab === "fans") {
    const totalNum = await countFans(workspaceId, search);
    const rows = await listFansPage(workspaceId, offset, pageSize, search);
    const totalPages = Math.max(1, Math.ceil(totalNum / pageSize));
    return {
      users: rows.map(mapRow),
      total: totalNum,
      page: Math.min(page, totalPages),
      pageSize,
      totalPages: totalNum === 0 ? 0 : totalPages,
      search,
    };
  }

  if (tab === "rockstars") {
    const totalNum = await countRockstars(workspaceId, search);
    const rows = await listRockstarsPage(workspaceId, offset, pageSize, search);
    const totalPages = Math.max(1, Math.ceil(totalNum / pageSize));
    return {
      users: rows.map(mapRow),
      total: totalNum,
      page: Math.min(page, totalPages),
      pageSize,
      totalPages: totalNum === 0 ? 0 : totalPages,
      search,
    };
  }

  const kind: InstagramRelationKind =
    tab === "followers" ? "FOLLOWER" : "FOLLOWING";

  const where: Prisma.InstagramRelationWhereInput = {
    instagramAccountId: workspaceId,
    kind,
    ...(search
      ? {
          OR: [
            { username: { contains: search } },
            { fullName: { contains: search } },
          ],
        }
      : {}),
  };

  const [total, rows] = await Promise.all([
    prisma.instagramRelation.count({ where }),
    prisma.instagramRelation.findMany({
      where,
      orderBy: { username: "asc" },
      skip: offset,
      take: pageSize,
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return {
    users: rows.map(mapRow),
    total,
    page: total === 0 ? 1 : Math.min(page, totalPages),
    pageSize,
    totalPages: total === 0 ? 0 : totalPages,
    search,
  };
}
