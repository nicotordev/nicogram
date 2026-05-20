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
  whitelisted: boolean;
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
  whitelisted: number | boolean;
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
    whitelisted: Boolean(row.whitelisted),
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

function likePattern(search: string) {
  return `%${search.trim()}%`;
}

/** Fans: followers you do not follow back (anti-join on username). */
async function countFans(workspaceId: string, search = ""): Promise<number> {
  const q = searchFilter(search);
  if (q) {
    const pattern = likePattern(q);
    const rows = await prisma.$queryRaw<[{ count: bigint }]>`
      SELECT COUNT(*) AS count
      FROM InstagramRelation f
      LEFT JOIN InstagramRelation g
        ON g.instagramAccountId = f.instagramAccountId
        AND g.kind = 'FOLLOWING'
        AND g.username = f.username
      WHERE f.instagramAccountId = ${workspaceId}
        AND f.kind = 'FOLLOWER'
        AND g.id IS NULL
        AND (f.username LIKE ${pattern} OR COALESCE(f.fullName, '') LIKE ${pattern})
    `;
    return Number(rows[0]?.count ?? 0);
  }

  const rows = await prisma.$queryRaw<[{ count: bigint }]>`
    SELECT COUNT(*) AS count
    FROM InstagramRelation f
    LEFT JOIN InstagramRelation g
      ON g.instagramAccountId = f.instagramAccountId
      AND g.kind = 'FOLLOWING'
      AND g.username = f.username
    WHERE f.instagramAccountId = ${workspaceId}
      AND f.kind = 'FOLLOWER'
      AND g.id IS NULL
  `;
  return Number(rows[0]?.count ?? 0);
}

/** Rockstars: following that do not follow you back. */
async function countRockstars(
  workspaceId: string,
  search = "",
): Promise<number> {
  const q = searchFilter(search);
  if (q) {
    const pattern = likePattern(q);
    const rows = await prisma.$queryRaw<[{ count: bigint }]>`
      SELECT COUNT(*) AS count
      FROM InstagramRelation g
      LEFT JOIN InstagramRelation f
        ON f.instagramAccountId = g.instagramAccountId
        AND f.kind = 'FOLLOWER'
        AND f.username = g.username
      WHERE g.instagramAccountId = ${workspaceId}
        AND g.kind = 'FOLLOWING'
        AND f.id IS NULL
        AND (g.username LIKE ${pattern} OR COALESCE(g.fullName, '') LIKE ${pattern})
    `;
    return Number(rows[0]?.count ?? 0);
  }

  const rows = await prisma.$queryRaw<[{ count: bigint }]>`
    SELECT COUNT(*) AS count
    FROM InstagramRelation g
    LEFT JOIN InstagramRelation f
      ON f.instagramAccountId = g.instagramAccountId
      AND f.kind = 'FOLLOWER'
      AND f.username = g.username
    WHERE g.instagramAccountId = ${workspaceId}
      AND g.kind = 'FOLLOWING'
      AND f.id IS NULL
  `;
  return Number(rows[0]?.count ?? 0);
}

const getCachedFansCount = cache(countFans);
const getCachedRockstarsCount = cache(countRockstars);

async function listFansPage(
  workspaceId: string,
  offset: number,
  limit: number,
  search: string,
): Promise<RelationRow[]> {
  const q = searchFilter(search);
  if (q) {
    const pattern = likePattern(q);
    return prisma.$queryRaw<RelationRow[]>`
      SELECT f.id, f.instagramPk, f.username, f.fullName, f.imageURL, f.isVerified, f.isPrivate, f.whitelisted
      FROM InstagramRelation f
      LEFT JOIN InstagramRelation g
        ON g.instagramAccountId = f.instagramAccountId
        AND g.kind = 'FOLLOWING'
        AND g.username = f.username
      WHERE f.instagramAccountId = ${workspaceId}
        AND f.kind = 'FOLLOWER'
        AND g.id IS NULL
        AND (f.username LIKE ${pattern} OR COALESCE(f.fullName, '') LIKE ${pattern})
      ORDER BY f.username ASC
      LIMIT ${limit} OFFSET ${offset}
    `;
  }

  return prisma.$queryRaw<RelationRow[]>`
    SELECT f.id, f.instagramPk, f.username, f.fullName, f.imageURL, f.isVerified, f.isPrivate, f.whitelisted
    FROM InstagramRelation f
    LEFT JOIN InstagramRelation g
      ON g.instagramAccountId = f.instagramAccountId
      AND g.kind = 'FOLLOWING'
      AND g.username = f.username
    WHERE f.instagramAccountId = ${workspaceId}
      AND f.kind = 'FOLLOWER'
      AND g.id IS NULL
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
    const pattern = likePattern(q);
    return prisma.$queryRaw<RelationRow[]>`
      SELECT g.id, g.instagramPk, g.username, g.fullName, g.imageURL, g.isVerified, g.isPrivate
      FROM InstagramRelation g
      LEFT JOIN InstagramRelation f
        ON f.instagramAccountId = g.instagramAccountId
        AND f.kind = 'FOLLOWER'
        AND f.username = g.username
      WHERE g.instagramAccountId = ${workspaceId}
        AND g.kind = 'FOLLOWING'
        AND f.id IS NULL
        AND (g.username LIKE ${pattern} OR COALESCE(g.fullName, '') LIKE ${pattern})
      ORDER BY g.username ASC
      LIMIT ${limit} OFFSET ${offset}
    `;
  }

  return prisma.$queryRaw<RelationRow[]>`
    SELECT g.id, g.instagramPk, g.username, g.fullName, g.imageURL, g.isVerified, g.isPrivate
    FROM InstagramRelation g
    LEFT JOIN InstagramRelation f
      ON f.instagramAccountId = g.instagramAccountId
      AND f.kind = 'FOLLOWER'
      AND f.username = g.username
    WHERE g.instagramAccountId = ${workspaceId}
      AND g.kind = 'FOLLOWING'
      AND f.id IS NULL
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
      getCachedFansCount(workspaceId),
      getCachedRockstarsCount(workspaceId),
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
    const totalNum = await getCachedFansCount(workspaceId, search);
    const totalPages =
      totalNum === 0 ? 0 : Math.max(1, Math.ceil(totalNum / pageSize));
    const effectivePage = totalNum === 0 ? 1 : Math.min(page, totalPages);
    const rows = await listFansPage(
      workspaceId,
      (effectivePage - 1) * pageSize,
      pageSize,
      search,
    );
    return {
      users: rows.map(mapRow),
      total: totalNum,
      page: effectivePage,
      pageSize,
      totalPages,
      search,
    };
  }

  if (tab === "rockstars") {
    const totalNum = await getCachedRockstarsCount(workspaceId, search);
    const totalPages =
      totalNum === 0 ? 0 : Math.max(1, Math.ceil(totalNum / pageSize));
    const effectivePage = totalNum === 0 ? 1 : Math.min(page, totalPages);
    const rows = await listRockstarsPage(
      workspaceId,
      (effectivePage - 1) * pageSize,
      pageSize,
      search,
    );
    return {
      users: rows.map(mapRow),
      total: totalNum,
      page: effectivePage,
      pageSize,
      totalPages,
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

  const total = await prisma.instagramRelation.count({ where });
  const totalPages = total === 0 ? 0 : Math.max(1, Math.ceil(total / pageSize));
  const effectivePage = total === 0 ? 1 : Math.min(page, totalPages);
  const rows = await prisma.instagramRelation.findMany({
    where,
    orderBy: { username: "asc" },
    skip: (effectivePage - 1) * pageSize,
    take: pageSize,
  });

  return {
    users: rows.map(mapRow),
    total,
    page: effectivePage,
    pageSize,
    totalPages,
    search,
  };
}
