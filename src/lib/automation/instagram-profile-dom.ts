import type { DomProfileExtract } from "@/lib/instagram-profile";
import type { Page } from "playwright";

/** Avatar HD desde srcset / og:image / alt de perfil. */
export async function extractProfilePictureFromDom(
  page: Page,
  username: string,
): Promise<string | null> {
  return page.evaluate((user) => {
    function bestFromSrcset(srcset: string | null): string | null {
      if (!srcset) return null;
      const parts = srcset
        .split(",")
        .map((s) => s.trim().split(/\s+/)[0])
        .filter(Boolean);
      return parts[parts.length - 1] ?? null;
    }

    const candidates: string[] = [];

    const og = document.querySelector('meta[property="og:image"]');
    const ogContent = og?.getAttribute("content");
    if (ogContent?.startsWith("http")) candidates.push(ogContent);

    const imgs = document.querySelectorAll("header img, main header img");
    for (const img of imgs) {
      const alt = (img.getAttribute("alt") ?? "").toLowerCase();
      const src = img.getAttribute("src");
      const fromSet = bestFromSrcset(img.getAttribute("srcset"));
      const isProfile =
        alt.includes("perfil") ||
        alt.includes("profile picture") ||
        alt.includes("foto del perfil") ||
        alt.includes(user.toLowerCase());

      if (!isProfile && !src?.includes("cdninstagram")) continue;

      if (fromSet) candidates.push(fromSet);
      if (src?.startsWith("http")) candidates.push(src);
    }

    const unique = [...new Set(candidates)];
    unique.sort((a, b) => b.length - a.length);
    return unique[0] ?? null;
  }, username);
}

/** Lee estadísticas, avatar y grid de publicaciones del DOM renderizado. */
export async function extractProfileFromDom(
  page: Page,
  username: string,
): Promise<DomProfileExtract> {
  const imageURL = await extractProfilePictureFromDom(page, username);

  const dom = await page.evaluate((user) => {
    const origin = "https://www.instagram.com";
    const profileUser = user.toLowerCase();

    function parseCount(raw: string): number {
      const t = raw.trim().replace(/\s/g, "");
      if (!t) return 0;
      const n = t.replace(/[^\d,.]/g, "");
      if (/^\d{1,3}(\.\d{3})+$/.test(n)) {
        return Number.parseInt(n.replace(/\./g, ""), 10) || 0;
      }
      return Number.parseInt(n.replace(/[,.]/g, ""), 10) || 0;
    }

    function parseEngagementCount(
      raw: string | null | undefined,
    ): number | null {
      if (!raw) return null;
      const t = raw.trim().replace(/\s/g, "");
      if (!t) return null;
      const n = t.replace(/[^\d,.]/g, "");
      if (/^\d{1,3}(\.\d{3})+$/.test(n)) {
        return Number.parseInt(n.replace(/\./g, ""), 10) || null;
      }
      const parsed = Number.parseInt(n.replace(/[,.]/g, ""), 10);
      return Number.isFinite(parsed) ? parsed : null;
    }

    function engagementFromAriaLabel(label: string): {
      likes: number | null;
      comments: number | null;
    } {
      const lower = label.toLowerCase();
      const likesM = lower.match(/([\d.,]+)\s*(me gusta|likes?)\b/);
      const commentsM = lower.match(/([\d.,]+)\s*(comentarios|comments?)\b/);
      return {
        likes: likesM ? parseEngagementCount(likesM[1]!) : null,
        comments: commentsM ? parseEngagementCount(commentsM[1]!) : null,
      };
    }

    function engagementFromOverlay(link: Element): {
      likes: number | null;
      comments: number | null;
    } {
      const lis = link.querySelectorAll("ul li");
      if (lis.length >= 2) {
        return {
          likes: parseEngagementCount(lis[0]?.textContent),
          comments: parseEngagementCount(lis[1]?.textContent),
        };
      }
      const spans = link.querySelectorAll("span");
      const nums: number[] = [];
      for (const span of spans) {
        const n = parseEngagementCount(span.textContent);
        if (n != null && n > 0) nums.push(n);
      }
      if (nums.length >= 2) {
        return { likes: nums[0]!, comments: nums[1]! };
      }
      return { likes: null, comments: null };
    }

    function isPinIconPresent(root: ParentNode): boolean {
      const svgs = root.querySelectorAll("svg[aria-label], svg title");
      for (const svg of svgs) {
        const label =
          svg.getAttribute("aria-label") ??
          svg.querySelector("title")?.textContent ??
          "";
        const lower = label.toLowerCase();
        if (
          lower.includes("pinned") ||
          lower.includes("fijad") ||
          lower.includes("pin ")
        ) {
          return true;
        }
      }
      return false;
    }

    const header =
      document.querySelector("header") ??
      document.querySelector('[role="main"] header');
    const headerText = header?.textContent ?? "";

    let posts = 0;
    let followers = 0;
    let following = 0;

    const statItems = header?.querySelectorAll("li") ?? [];
    for (const li of statItems) {
      const label = (li.textContent ?? "").toLowerCase();
      const numEl = li.querySelector("span[title], span");
      const raw = numEl?.getAttribute("title") ?? numEl?.textContent ?? "";
      const value = parseCount(raw);
      if (/publicacion|posts/.test(label)) {
        posts = value;
      } else if (/seguidores|followers/.test(label)) {
        followers = value;
      } else if (/seguidos|following/.test(label)) {
        following = value;
      }
    }

    if (posts === 0 && followers === 0) {
      const postsM = headerText.match(/([\d.,]+)\s*(publicaciones|posts)/i);
      const followersM = headerText.match(
        /([\d.,]+)\s*(seguidores|followers)/i,
      );
      const followingM = headerText.match(/([\d.,]+)\s*(seguidos|following)/i);
      posts = postsM ? parseCount(postsM[1]!) : 0;
      followers = followersM ? parseCount(followersM[1]!) : 0;
      following = followingM ? parseCount(followingM[1]!) : 0;
    }

    const bioEl =
      header?.querySelector("span[dir='auto']") ??
      document.querySelector("header section span");
    const biography =
      bioEl?.textContent?.trim() &&
      !bioEl.textContent.match(/^(publicaciones|posts|seguidores)/i)
        ? bioEl.textContent.trim()
        : null;

    const h1 = header?.querySelector("h2, h1");
    const displayName = h1?.textContent?.trim() || null;

    function isProfileOwnerPostHref(href: string): boolean {
      if (/^\/p\/[A-Za-z0-9_-]+\/?$/i.test(href)) return true;
      if (/^\/reel\/[A-Za-z0-9_-]+\/?$/i.test(href)) return true;
      if (new RegExp(`^/${profileUser}/p/`, "i").test(href)) return true;
      if (new RegExp(`^/${profileUser}/reel/`, "i").test(href)) return true;
      return false;
    }

    function isExcludedPostLink(a: Element): boolean {
      if (a.closest("header")) return true;
      if (a.closest("nav")) return true;
      if (a.closest("aside")) return true;
      if (a.closest("footer")) return true;
      if (a.closest('[role="dialog"]')) return true;
      const aria = (a.getAttribute("aria-label") ?? "").toLowerCase();
      if (/sponsored|publicidad|patrocinad|advertiser/.test(aria)) return true;
      return false;
    }

    const gridRoot =
      document.querySelector('[role="tabpanel"]') ??
      document.querySelector("main");

    const media: DomProfileExtract["media"] = [];
    const seen = new Set<string>();
    const maxPosts = posts > 0 && posts < 120 ? posts : 60;

    const postLinks = gridRoot
      ? gridRoot.querySelectorAll('a[href*="/p/"], a[href*="/reel/"]')
      : [];

    for (const a of postLinks) {
      if (isExcludedPostLink(a)) continue;

      const href = a.getAttribute("href") ?? "";
      if (!isProfileOwnerPostHref(href)) continue;

      const match = href.match(/\/(p|reel)\/([A-Za-z0-9_-]+)/);
      if (!match) continue;
      const shortcode = match[2]!;
      if (seen.has(shortcode)) continue;
      seen.add(shortcode);

      const img = a.querySelector("img[src]") ?? a.querySelector("img");
      const thumbnailUrl =
        img?.getAttribute("src") ??
        img?.getAttribute("srcset")?.split(",")[0]?.trim().split(/\s+/)[0] ??
        null;
      const isReel = match[1] === "reel";
      const isPinned = isPinIconPresent(a);

      const ariaLabel = a.getAttribute("aria-label") ?? "";
      const fromAria = engagementFromAriaLabel(ariaLabel);
      const fromOverlay = engagementFromOverlay(a);

      media.push({
        instagramMediaPk: shortcode,
        shortcode,
        caption: null,
        mediaType: isReel ? "REEL" : "IMAGE",
        thumbnailUrl,
        permalink: `${origin}/${match[1]}/${shortcode}/`,
        likeCount: fromAria.likes ?? fromOverlay.likes,
        commentCount: fromAria.comments ?? fromOverlay.comments,
        takenAt: null,
        isPinned,
      });
      if (media.length >= maxPosts) break;
    }

    return {
      instagramPk: null,
      displayName,
      biography,
      imageURL: null,
      followersCount: followers,
      followingCount: following,
      mediaCount: posts || media.length,
      media,
    };
  }, username);

  return {
    ...dom,
    imageURL: imageURL ?? dom.imageURL,
  };
}
