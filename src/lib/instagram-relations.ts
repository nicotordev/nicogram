import { normalizeInstagramImageUrl } from "@/lib/instagram-profile";
import type { InstagramRelationKind } from "../../generated/prisma";

export type InstagramRelationUser = {
  instagramPk: string;
  username: string;
  fullName: string | null;
  imageURL: string | null;
  isVerified: boolean;
  isPrivate: boolean;
};

export type RelationListTab = "followers" | "following" | "fans" | "rockstars";

const RELATION_TABS: RelationListTab[] = [
  "followers",
  "following",
  "fans",
  "rockstars",
];

export function parseRelationListTab(
  value: string | undefined,
): RelationListTab {
  if (value && RELATION_TABS.includes(value as RelationListTab)) {
    return value as RelationListTab;
  }
  return "followers";
}

export function buildRelationsListHref(
  workspaceId: string,
  options: {
    tab: RelationListTab;
    page?: number;
    search?: string;
  },
): string {
  const params = new URLSearchParams({ tab: options.tab });
  if (options.page && options.page > 1) {
    params.set("page", String(options.page));
  }
  const q = options.search?.trim();
  if (q) params.set("q", q);
  return `/workspace/${workspaceId}/relations?${params.toString()}`;
}

export const RELATION_TAB_LABELS: Record<
  RelationListTab,
  { label: string; description: string }
> = {
  followers: {
    label: "Seguidores",
    description: "Personas que siguen esta cuenta",
  },
  following: {
    label: "Seguidos",
    description: "Cuentas que esta cuenta sigue",
  },
  fans: {
    label: "Fans",
    description: "Te siguen y tú no los sigues",
  },
  rockstars: {
    label: "Rockstars",
    description: "Tú los sigues y no te siguen",
  },
};

type UserNode = {
  id?: string;
  pk?: string;
  username?: string;
  full_name?: string;
  profile_pic_url?: string;
  profile_pic_url_hd?: string;
  hd_profile_pic_url_info?: { url?: string };
  is_verified?: boolean;
  is_private?: boolean;
};

function parseUserNode(node: UserNode): InstagramRelationUser | null {
  const username = node.username?.trim();
  const pk = (node.pk ?? node.id)?.trim();
  if (!username || !pk) return null;

  return {
    instagramPk: pk,
    username,
    fullName: node.full_name?.trim() || null,
    imageURL: normalizeInstagramImageUrl(
      node.hd_profile_pic_url_info?.url ||
        node.profile_pic_url_hd ||
        node.profile_pic_url,
    ),
    isVerified: Boolean(node.is_verified),
    isPrivate: Boolean(node.is_private),
  };
}

function isUserNode(record: Record<string, unknown>): boolean {
  return (
    typeof record.username === "string" &&
    (typeof record.pk === "string" || typeof record.id === "string")
  );
}

/** Extrae usuarios de respuestas de friendships / GraphQL. */
export function extractUsersFromApiJson(
  body: unknown,
  depth = 0,
  seen = new Map<string, InstagramRelationUser>(),
): InstagramRelationUser[] {
  if (!body || typeof body !== "object" || depth > 24) {
    return [...seen.values()];
  }

  if (Array.isArray(body)) {
    for (const entry of body) {
      extractUsersFromApiJson(entry, depth + 1, seen);
    }
    return [...seen.values()];
  }

  const record = body as Record<string, unknown>;

  if (Array.isArray(record.users)) {
    for (const user of record.users) {
      if (!user || typeof user !== "object") continue;
      const parsed = parseUserNode(user as UserNode);
      if (parsed) seen.set(parsed.username.toLowerCase(), parsed);
    }
  }

  if (isUserNode(record)) {
    const parsed = parseUserNode(record as UserNode);
    if (parsed) seen.set(parsed.username.toLowerCase(), parsed);
  }

  const node = record.node;
  if (node && typeof node === "object") {
    const parsed = parseUserNode(node as UserNode);
    if (parsed) seen.set(parsed.username.toLowerCase(), parsed);
  }

  for (const value of Object.values(record)) {
    extractUsersFromApiJson(value, depth + 1, seen);
  }

  return [...seen.values()];
}

export type RelationsApiPage = {
  users: InstagramRelationUser[];
  nextMaxId: string | null;
  hasMore: boolean;
  rankToken: string | null;
};

function deepFindPaginationFields(
  obj: unknown,
  depth = 0,
): Omit<RelationsApiPage, "users"> {
  let nextMaxId: string | null = null;
  let hasMore = false;
  let rankToken: string | null = null;

  if (!obj || typeof obj !== "object" || depth > 22) {
    return { nextMaxId, hasMore, rankToken };
  }

  const record = obj as Record<string, unknown>;

  if (record.next_max_id != null && record.next_max_id !== "") {
    nextMaxId = String(record.next_max_id);
  }
  if (record.next_min_id != null && record.next_min_id !== "" && !nextMaxId) {
    nextMaxId = String(record.next_min_id);
  }
  if (typeof record.more_available === "boolean") {
    hasMore = record.more_available;
  }
  if (record.big_list === true) {
    hasMore = true;
  }
  if (typeof record.rank_token === "string") {
    rankToken = record.rank_token;
  }
  if (
    typeof record.end_cursor === "string" &&
    record.end_cursor &&
    !nextMaxId
  ) {
    nextMaxId = record.end_cursor;
  }
  if (record.has_next_page === true) {
    hasMore = true;
  }

  for (const value of Object.values(record)) {
    const child = deepFindPaginationFields(value, depth + 1);
    if (child.nextMaxId && !nextMaxId) nextMaxId = child.nextMaxId;
    if (child.hasMore) hasMore = true;
    if (child.rankToken && !rankToken) rankToken = child.rankToken;
  }

  return {
    nextMaxId,
    hasMore: hasMore || Boolean(nextMaxId),
    rankToken,
  };
}

export function parseRelationsPageFromApiJson(body: unknown): RelationsApiPage {
  return {
    users: extractUsersFromApiJson(body),
    ...deepFindPaginationFields(body),
  };
}

export function mergeRelationUsers(
  ...lists: InstagramRelationUser[][]
): InstagramRelationUser[] {
  const byUsername = new Map<string, InstagramRelationUser>();
  for (const list of lists) {
    for (const user of list) {
      const key = user.username.toLowerCase();
      const prev = byUsername.get(key);
      if (!prev) {
        byUsername.set(key, user);
        continue;
      }
      byUsername.set(key, {
        ...prev,
        ...user,
        fullName: user.fullName ?? prev.fullName,
        imageURL: user.imageURL ?? prev.imageURL,
        isVerified: prev.isVerified || user.isVerified,
      });
    }
  }
  return [...byUsername.values()].sort((a, b) =>
    a.username.localeCompare(b.username, "es"),
  );
}

export function filterOwnUsername(
  users: InstagramRelationUser[],
  accountUsername: string,
): InstagramRelationUser[] {
  const self = accountUsername.toLowerCase();
  return users.filter((u) => u.username.toLowerCase() !== self);
}

export function computeFans(
  followers: InstagramRelationUser[],
  followingUsernames: Set<string>,
): InstagramRelationUser[] {
  return followers.filter(
    (u) => !followingUsernames.has(u.username.toLowerCase()),
  );
}

export function computeRockstars(
  following: InstagramRelationUser[],
  followerUsernames: Set<string>,
): InstagramRelationUser[] {
  return following.filter(
    (u) => !followerUsernames.has(u.username.toLowerCase()),
  );
}

export function relationKindForTab(
  tab: "followers" | "following",
): InstagramRelationKind {
  return tab === "followers" ? "FOLLOWER" : "FOLLOWING";
}
