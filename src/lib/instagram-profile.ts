import type { InstagramMediaType } from "../../generated/prisma";

const INSTAGRAM_ORIGIN = "https://www.instagram.com";

export type InstagramProfileSync = {
  instagramPk: string;
  displayName: string | null;
  biography: string | null;
  imageURL: string | null;
  followersCount: number;
  followingCount: number;
  mediaCount: number;
  isPrivate: boolean;
  isVerified: boolean;
  media: InstagramMediaSyncItem[];
};

export type InstagramMediaSyncItem = {
  instagramMediaPk: string;
  shortcode: string | null;
  caption: string | null;
  mediaType: InstagramMediaType;
  thumbnailUrl: string | null;
  permalink: string | null;
  likeCount: number | null;
  commentCount: number | null;
  takenAt: Date | null;
  isPinned: boolean;
};

type ProfileUser = {
  id?: string;
  pk?: string;
  username?: string;
  full_name?: string;
  biography?: string;
  profile_pic_url_hd?: string;
  profile_pic_url?: string;
  hd_profile_pic_url_info?: { url?: string };
  is_private?: boolean;
  is_verified?: boolean;
  follower_count?: number;
  following_count?: number;
  media_count?: number;
  edge_followed_by?: { count?: number };
  edge_follow?: { count?: number };
  edge_owner_to_timeline_media?: {
    count?: number;
    edges?: Array<{ node?: MediaNode }>;
  };
};

type WebProfileResponse = {
  data?: { user?: ProfileUser };
  user?: ProfileUser;
};

type MediaNode = {
  id?: string;
  shortcode?: string;
  code?: string;
  display_url?: string;
  thumbnail_src?: string;
  image_versions2?: { candidates?: Array<{ url?: string }> };
  is_video?: boolean;
  taken_at_timestamp?: number;
  taken_at?: number;
  __typename?: string;
  media_type?: number;
  edge_media_to_caption?: {
    edges?: Array<{ node?: { text?: string } }>;
  };
  caption?: { text?: string } | string;
  edge_liked_by?: { count?: number };
  like_count?: number;
  edge_media_to_comment?: { count?: number };
  comment_count?: number;
  is_pinned?: boolean;
  pinned_for_users?: unknown[];
};

function mapMediaType(node: MediaNode): InstagramMediaType {
  const typename = node.__typename ?? "";
  if (typename.includes("Sidecar") || node.media_type === 8) return "CAROUSEL";
  if (node.is_video || typename.includes("Video") || node.media_type === 2) {
    return "VIDEO";
  }
  return "IMAGE";
}

function mediaThumbnail(node: MediaNode): string | null {
  return (
    node.display_url?.trim() ||
    node.thumbnail_src?.trim() ||
    node.image_versions2?.candidates?.[0]?.url?.trim() ||
    null
  );
}

function mediaCaption(node: MediaNode): string | null {
  if (typeof node.caption === "string") return node.caption.trim() || null;
  const fromEdge = node.edge_media_to_caption?.edges?.[0]?.node?.text?.trim();
  if (fromEdge) return fromEdge;
  if (
    node.caption &&
    typeof node.caption === "object" &&
    "text" in node.caption
  ) {
    return node.caption.text?.trim() || null;
  }
  return null;
}

function parseMediaNode(node: MediaNode): InstagramMediaSyncItem | null {
  const pk = node.id?.trim();
  const shortcode = (node.shortcode ?? node.code)?.trim() || null;
  if (!pk && !shortcode) return null;

  const takenAtRaw = node.taken_at_timestamp ?? node.taken_at;

  return {
    instagramMediaPk: pk ?? shortcode!,
    shortcode,
    caption: mediaCaption(node),
    mediaType: mapMediaType(node),
    thumbnailUrl: mediaThumbnail(node),
    permalink: shortcode ? `${INSTAGRAM_ORIGIN}/p/${shortcode}/` : null,
    likeCount: node.edge_liked_by?.count ?? node.like_count ?? null,
    commentCount:
      node.edge_media_to_comment?.count ?? node.comment_count ?? null,
    takenAt: takenAtRaw ? new Date(takenAtRaw * 1000) : null,
    isPinned: nodeIsPinned(node),
  };
}

function isShortcodePinnedInHtml(html: string, shortcode: string): boolean {
  const idx = html.indexOf(`"shortcode":"${shortcode}"`);
  if (idx === -1) return false;
  const chunk = html.slice(Math.max(0, idx - 280), idx + 120);
  return (
    /"is_pinned":\s*true/.test(chunk) ||
    /"pinned_for_users":\s*\[(?!\])/.test(chunk)
  );
}

function userFromResponse(body: WebProfileResponse): ProfileUser | null {
  return body.data?.user ?? body.user ?? null;
}

function deepFindUser(obj: unknown, depth = 0): ProfileUser | null {
  if (!obj || typeof obj !== "object" || depth > 14) return null;
  const record = obj as Record<string, unknown>;

  const hasUsername = typeof record.username === "string";
  const hasProfileSignals =
    record.biography !== undefined ||
    record.follower_count !== undefined ||
    record.edge_followed_by !== undefined ||
    record.edge_owner_to_timeline_media !== undefined;

  if (hasUsername && hasProfileSignals) {
    return record as ProfileUser;
  }

  for (const value of Object.values(record)) {
    const found = deepFindUser(value, depth + 1);
    if (found) return found;
  }
  return null;
}

export function normalizeInstagramImageUrl(
  url: string | null | undefined,
): string | null {
  if (!url?.trim()) return null;
  return unescapeInstagramJsonString(url.trim()).replace(/&amp;/g, "&");
}

function profileImageUrl(user: ProfileUser): string | null {
  return normalizeInstagramImageUrl(
    user.hd_profile_pic_url_info?.url ||
      user.profile_pic_url_hd ||
      user.profile_pic_url,
  );
}

function nodeIsPinned(node: MediaNode): boolean {
  return Boolean(
    node.is_pinned ||
    (Array.isArray(node.pinned_for_users) && node.pinned_for_users.length > 0),
  );
}

export function sortSyncMedia(
  media: InstagramMediaSyncItem[],
): InstagramMediaSyncItem[] {
  return [...media].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    const ta = a.takenAt?.getTime() ?? 0;
    const tb = b.takenAt?.getTime() ?? 0;
    return tb - ta;
  });
}

function userPk(user: ProfileUser): string | null {
  const id = user.id ?? user.pk;
  return id?.trim() || null;
}

function parseCountFromText(raw: string): number {
  const normalized = raw.trim().replace(/\s/g, "");
  if (!normalized) return 0;
  const compact = normalized.replace(/[^\d,.]/g, "");
  if (compact.includes(",") && !compact.includes(".")) {
    return Number.parseInt(compact.replace(/,/g, ""), 10) || 0;
  }
  if (compact.includes(".") && compact.includes(",")) {
    return Number.parseInt(compact.replace(/[.,]/g, ""), 10) || 0;
  }
  if (/^\d{1,3}(\.\d{3})+$/.test(compact)) {
    return Number.parseInt(compact.replace(/\./g, ""), 10) || 0;
  }
  return Number.parseInt(compact.replace(/[,.]/g, ""), 10) || 0;
}

export function mapUserToProfile(user: ProfileUser): InstagramProfileSync {
  const pk = userPk(user);
  if (!pk) {
    throw new Error("No se pudo leer el perfil de Instagram.");
  }

  const edges = user.edge_owner_to_timeline_media?.edges ?? [];
  const media = edges
    .map((e) => (e.node ? parseMediaNode(e.node) : null))
    .filter((m): m is InstagramMediaSyncItem => m !== null);

  const followers = user.edge_followed_by?.count ?? user.follower_count ?? 0;
  const following = user.edge_follow?.count ?? user.following_count ?? 0;
  const mediaCount =
    user.edge_owner_to_timeline_media?.count ??
    user.media_count ??
    media.length;

  return {
    instagramPk: pk,
    displayName: user.full_name?.trim() || null,
    biography: user.biography?.trim() || null,
    imageURL: profileImageUrl(user),
    followersCount: followers,
    followingCount: following,
    mediaCount,
    isPrivate: Boolean(user.is_private),
    isVerified: Boolean(user.is_verified),
    media,
  };
}

export function parseProfileFromApiJson(body: unknown): InstagramProfileSync {
  const direct = userFromResponse(body as WebProfileResponse);
  const user = direct ?? deepFindUser(body);
  if (!user) {
    throw new Error("No se pudo leer el perfil de Instagram.");
  }
  return mapUserToProfile(user);
}

function unescapeInstagramJsonString(s: string): string {
  return s
    .replace(/\\u([\dA-Fa-f]{4})/g, (_, h) =>
      String.fromCharCode(Number.parseInt(h, 16)),
    )
    .replace(/\\n/g, "\n")
    .replace(/\\"/g, '"')
    .replace(/\\\//g, "/");
}

function firstMatch(html: string, patterns: RegExp[]): string | null {
  for (const pattern of patterns) {
    const m = html.match(pattern);
    if (m?.[1]) return m[1];
  }
  return null;
}

function parseTimelineFromHtml(html: string): InstagramMediaSyncItem[] {
  const anchors = [
    '"edge_owner_to_timeline_media":',
    '"edge_felix_video_timeline":',
    '"xdt_api__v1__feed__user_timeline_graphql_connection":',
  ];

  for (const anchor of anchors) {
    const start = html.indexOf(anchor);
    if (start === -1) continue;

    const slice = html.slice(start + anchor.length);
    const edgesIdx = slice.indexOf('"edges":[');
    if (edgesIdx === -1) continue;

    const arrayStart = slice.indexOf("[", edgesIdx);
    if (arrayStart === -1) continue;

    let depth = 0;
    let end = -1;
    for (let i = arrayStart; i < slice.length; i++) {
      const ch = slice[i];
      if (ch === "[") depth++;
      else if (ch === "]") {
        depth--;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }
    if (end === -1) continue;

    try {
      const edges = JSON.parse(slice.slice(arrayStart, end + 1)) as Array<{
        node?: MediaNode;
      }>;
      const items = edges
        .map((e) => (e.node ? parseMediaNode(e.node) : null))
        .filter((m): m is InstagramMediaSyncItem => m !== null);
      if (items.length > 0) return items;
    } catch {
      /* try next anchor */
    }
  }

  return parseMediaShortcodesFromHtml(html);
}

/** Fallback: enlaces /p/ y /reel/ en el HTML embebido. */
function parseMediaShortcodesFromHtml(html: string): InstagramMediaSyncItem[] {
  const seen = new Set<string>();
  const items: InstagramMediaSyncItem[] = [];
  const linkRe = /"shortcode":"([A-Za-z0-9_-]+)"/g;
  const thumbRe = /"display_url":"((?:\\.|[^"\\])*)"/g;
  const thumbs: string[] = [];
  let tm: RegExpExecArray | null;
  while ((tm = thumbRe.exec(html)) !== null) {
    thumbs.push(unescapeInstagramJsonString(tm[1]!));
  }

  let i = 0;
  let lm: RegExpExecArray | null;
  while ((lm = linkRe.exec(html)) !== null) {
    const shortcode = lm[1]!;
    if (seen.has(shortcode)) continue;
    seen.add(shortcode);
    items.push({
      instagramMediaPk: shortcode,
      shortcode,
      caption: null,
      mediaType: "IMAGE",
      thumbnailUrl: thumbs[i] ?? null,
      permalink: `${INSTAGRAM_ORIGIN}/p/${shortcode}/`,
      likeCount: null,
      commentCount: null,
      takenAt: null,
      isPinned: isShortcodePinnedInHtml(html, shortcode),
    });
    i++;
    if (items.length >= 24) break;
  }
  return items;
}

export function parseProfileFromHtml(
  html: string,
): InstagramProfileSync | null {
  const userIdMatch =
    html.match(/"profile_id":"(\d+)"/) ??
    html.match(/"owner":\s*\{\s*"id":\s*"(\d+)"/) ??
    html.match(/"pk":"(\d+)"/);

  const followersRaw = firstMatch(html, [
    /"edge_followed_by":\s*\{\s*"count":\s*(\d+)/,
    /"follower_count":\s*(\d+)/,
  ]);
  const followingRaw = firstMatch(html, [
    /"edge_follow":\s*\{\s*"count":\s*(\d+)/,
    /"following_count":\s*(\d+)/,
  ]);
  const mediaCountRaw = firstMatch(html, [
    /"edge_owner_to_timeline_media":\s*\{\s*"count":\s*(\d+)/,
    /"media_count":\s*(\d+)/,
  ]);

  const fullNameMatch = html.match(/"full_name":"((?:\\.|[^"\\])*)"/);
  const bioMatch = html.match(/"biography":"((?:\\.|[^"\\])*)"/);
  const picMatch = firstMatch(html, [
    /"profile_pic_url_hd":"((?:\\.|[^"\\])*)"/,
    /"profile_pic_url":"((?:\\.|[^"\\])*)"/,
    /"hd_profile_pic_url_info":\s*\{\s*"url":\s*"((?:\\.|[^"\\])*)"/,
  ]);

  const isPrivateMatch = html.match(/"is_private":(true|false)/);
  const isVerifiedMatch = html.match(/"is_verified":(true|false)/);

  if (!userIdMatch && !bioMatch && !fullNameMatch) return null;

  const media = parseTimelineFromHtml(html);

  return {
    instagramPk: userIdMatch?.[1] ?? "0",
    displayName: fullNameMatch?.[1]
      ? unescapeInstagramJsonString(fullNameMatch[1])
      : null,
    biography: bioMatch?.[1] ? unescapeInstagramJsonString(bioMatch[1]) : null,
    imageURL: picMatch ? normalizeInstagramImageUrl(picMatch) : null,
    followersCount: followersRaw ? Number(followersRaw) : 0,
    followingCount: followingRaw ? Number(followingRaw) : 0,
    mediaCount: mediaCountRaw ? Number(mediaCountRaw) : media.length,
    isPrivate: isPrivateMatch?.[1] === "true",
    isVerified: isVerifiedMatch?.[1] === "true",
    media,
  };
}

export function mergeProfileSync(
  ...sources: Array<Partial<InstagramProfileSync> | null | undefined>
): InstagramProfileSync {
  const base: InstagramProfileSync = {
    instagramPk: "0",
    displayName: null,
    biography: null,
    imageURL: null,
    followersCount: 0,
    followingCount: 0,
    mediaCount: 0,
    isPrivate: false,
    isVerified: false,
    media: [],
  };

  const mediaByKey = new Map<string, InstagramMediaSyncItem>();

  for (const src of sources) {
    if (!src) continue;
    if (src.instagramPk && src.instagramPk !== "0") {
      base.instagramPk = src.instagramPk;
    }
    if (src.displayName) base.displayName = src.displayName;
    if (src.biography) base.biography = src.biography;
    if (src.imageURL) {
      const next = normalizeInstagramImageUrl(src.imageURL);
      const cur = normalizeInstagramImageUrl(base.imageURL);
      if (!cur || (next && next.length > cur.length)) {
        base.imageURL = next;
      }
    }
    if (src.followersCount && src.followersCount > 0) {
      base.followersCount = src.followersCount;
    }
    if (src.followingCount && src.followingCount > 0) {
      base.followingCount = src.followingCount;
    }
    if (src.mediaCount && src.mediaCount > 0) {
      base.mediaCount = src.mediaCount;
    }
    if (src.isPrivate) base.isPrivate = src.isPrivate;
    if (src.isVerified) base.isVerified = src.isVerified;
    for (const item of src.media ?? []) {
      const key = item.shortcode ?? item.instagramMediaPk;
      const prev = mediaByKey.get(key);
      if (prev) {
        mediaByKey.set(key, {
          ...prev,
          ...item,
          isPinned: prev.isPinned || item.isPinned,
          thumbnailUrl: item.thumbnailUrl ?? prev.thumbnailUrl,
          caption: item.caption ?? prev.caption,
          likeCount: item.likeCount ?? prev.likeCount,
          commentCount: item.commentCount ?? prev.commentCount,
          takenAt: item.takenAt ?? prev.takenAt,
        });
      } else {
        mediaByKey.set(key, item);
      }
    }
  }

  base.media = sortSyncMedia([...mediaByKey.values()]);
  if (base.mediaCount === 0 && base.media.length > 0) {
    base.mediaCount = base.media.length;
  }

  return base;
}

/** Extrae perfil del DOM visible (último recurso en el navegador). */
export type DomProfileExtract = {
  instagramPk: string | null;
  displayName: string | null;
  biography: string | null;
  imageURL: string | null;
  followersCount: number;
  followingCount: number;
  mediaCount: number;
  media: InstagramMediaSyncItem[];
};

export function domExtractToProfile(
  dom: DomProfileExtract,
): Partial<InstagramProfileSync> {
  return {
    instagramPk: dom.instagramPk ?? undefined,
    displayName: dom.displayName,
    biography: dom.biography,
    imageURL: dom.imageURL,
    followersCount: dom.followersCount,
    followingCount: dom.followingCount,
    mediaCount: dom.mediaCount || dom.media.length,
    media: dom.media,
  };
}

export function parseStatFromHeaderText(headerText: string): {
  posts: number;
  followers: number;
  following: number;
} {
  const posts =
    headerText.match(/([\d.,]+)\s*(publicaciones|posts)/i)?.[1] ?? "";
  const followers =
    headerText.match(/([\d.,]+)\s*(seguidores|followers)/i)?.[1] ?? "";
  const following =
    headerText.match(/([\d.,]+)\s*(seguidos|following)/i)?.[1] ?? "";

  return {
    posts: posts ? parseCountFromText(posts) : 0,
    followers: followers ? parseCountFromText(followers) : 0,
    following: following ? parseCountFromText(following) : 0,
  };
}
