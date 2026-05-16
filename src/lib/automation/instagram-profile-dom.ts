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

  return ((user) => {
    const origin = "https://www.instagram.com";

    function parseCount(raw: string): number {
      const t = raw.trim().replace(/\s/g, "");
      if (!t) return 0;
      const n = t.replace(/[^\d,.]/g, "");
      if (/^\d{1,3}(\.\d{3})+$/.test(n)) {
        return Number.parseInt(n.replace(/\./g, ""), 10) || 0;
      }
      return Number.parseInt(n.replace(/[,.]/g, ""), 10) || 0;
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

    const media: DomProfileExtract["media"] = [];
    const seen = new Set<string>();

    const postLinks = document.querySelectorAll(
      'a[href*="/p/"], a[href*="/reel/"]',
    );
    for (const a of postLinks) {
      const href = a.getAttribute("href") ?? "";
      const match = href.match(/\/(p|reel)\/([A-Za-z0-9_-]+)/);
      if (!match) continue;
      const shortcode = match[2]!;
      if (seen.has(shortcode)) continue;
      seen.add(shortcode);

      const img = a.querySelector("img[src]") ?? a.querySelector("img");
      const thumbnailUrl = img?.getAttribute("src") ?? null;
      const isReel = match[1] === "reel";
      const isPinned = isPinIconPresent(a);

      media.push({
        instagramMediaPk: shortcode,
        shortcode,
        caption: null,
        mediaType: isReel ? "REEL" : "IMAGE",
        thumbnailUrl,
        permalink: `${origin}/${match[1]}/${shortcode}/`,
        likeCount: null,
        commentCount: null,
        takenAt: null,
        isPinned,
      });
      if (media.length >= 30) break;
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
  },
  username).then((dom) => ({
    ...dom,
    imageURL: imageURL ?? dom.imageURL,
  }));
}
