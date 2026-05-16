import {
  launchHumanBrowser,
  resolveHeadless,
  type LaunchHumanBrowserOptions,
} from "@/lib/automation/browser";
import { humanPause } from "@/lib/automation/human";
import {
  detectInstagramSurface,
  recoverInstagramSurface,
} from "@/lib/automation/instagram-landing";
import { createLoginStepHandlerWithPage } from "@/lib/automation/login-steps";
import {
  filterOwnUsername,
  parseRelationsPageFromApiJson,
  type InstagramRelationUser,
} from "@/lib/instagram-relations";
import path from "node:path";
import type { Page, Response } from "playwright";

const INSTAGRAM_ORIGIN = "https://www.instagram.com";
const IG_WEB_APP_ID = "936619743392459";

const RELATIONS_API =
  /friendships\/\d+\/(followers|following)|edge_follow|edge_followed_by|follow_list|xdt_api__.*follow/i;

type RelationListKind = "followers" | "following";

type PaginationState = {
  nextMaxId: string | null;
  rankToken: string | null;
  hasMore: boolean;
};

export type FetchInstagramRelationsResult = {
  followers: InstagramRelationUser[];
  following: InstagramRelationUser[];
};

export type FetchInstagramRelationsViaBrowserOptions = {
  accountId: string;
  username: string;
  instagramPk?: string | null;
  expectedFollowersCount?: number | null;
  expectedFollowingCount?: number | null;
  proxy?: LaunchHumanBrowserOptions["proxy"];
  headless?: boolean;
  maxPerList?: number;
};

function isRelationsApiResponse(
  res: Response,
  kind: RelationListKind,
): boolean {
  if (res.status() !== 200) return false;
  const url = res.url();
  if (!RELATIONS_API.test(url)) return false;
  if (kind === "followers") {
    return /followers|followed_by|follower/i.test(url);
  }
  return (
    /\/following\//i.test(url) ||
    (/\/following/i.test(url) && !/followers/i.test(url))
  );
}

function userIdFromFriendshipsUrl(url: string): string | null {
  const m = url.match(/friendships\/(\d+)\/(followers|following)/i);
  return m?.[1] ?? null;
}

function mergeIntoMap(
  map: Map<string, InstagramRelationUser>,
  users: InstagramRelationUser[],
): void {
  for (const user of users) {
    const key = user.username.toLowerCase();
    const prev = map.get(key);
    if (!prev) {
      map.set(key, user);
      continue;
    }
    map.set(key, {
      ...prev,
      ...user,
      fullName: user.fullName ?? prev.fullName,
      imageURL: user.imageURL ?? prev.imageURL,
      instagramPk: /^\d+$/.test(user.instagramPk)
        ? user.instagramPk
        : prev.instagramPk,
      isVerified: prev.isVerified || user.isVerified,
    });
  }
}

function targetReached(
  collected: number,
  target: number | null | undefined,
): boolean {
  if (!target || target <= 0) return false;
  return collected >= Math.floor(target * 0.97);
}

function relationsDialog(page: Page) {
  return page
    .locator('motion-dialog[role="dialog"], div[role="dialog"]')
    .filter({ has: page.locator('a[href^="/"]') })
    .first();
}

async function waitForRelationsDialog(
  page: Page,
  timeoutMs = 20_000,
): Promise<boolean> {
  try {
    await relationsDialog(page).waitFor({
      state: "visible",
      timeout: timeoutMs,
    });
    await humanPause(800, 1200);
    return true;
  } catch {
    return false;
  }
}

async function closeRelationsDialog(page: Page): Promise<void> {
  const dialog = relationsDialog(page);
  if (!(await dialog.isVisible().catch(() => false))) return;

  const closeBtn = page
    .locator(
      'svg[aria-label="Cerrar"], svg[aria-label="Close"], button[aria-label="Cerrar"], button[aria-label="Close"]',
    )
    .first();
  if (await closeBtn.isVisible().catch(() => false)) {
    await closeBtn.click({ timeout: 3000 }).catch(() => {});
    await humanPause(400, 700);
  }

  await page.keyboard.press("Escape");
  await humanPause(500, 900);

  if (await dialog.isVisible().catch(() => false)) {
    await page.keyboard.press("Escape");
    await humanPause(400, 700);
  }
}

async function readInstagramPkFromPage(page: Page): Promise<string | null> {
  const fromHtml = await page.evaluate(() => {
    const html = document.documentElement.innerHTML;
    const patterns = [
      /"profile_id":"(\d+)"/,
      /"owner_id":"(\d+)"/,
      /"pk":"(\d+)"/,
    ];
    for (const re of patterns) {
      const m = html.match(re);
      if (m?.[1]) return m[1];
    }
    return null;
  });
  return fromHtml;
}

async function ensureOnProfile(
  page: Page,
  username: string,
  steps: ReturnType<typeof createLoginStepHandlerWithPage>,
): Promise<void> {
  const profileUrl = `${INSTAGRAM_ORIGIN}/${encodeURIComponent(username)}/`;
  const onProfile =
    page
      .url()
      .toLowerCase()
      .includes(`instagram.com/${username.toLowerCase()}`) &&
    !page.url().includes("/followers") &&
    !page.url().includes("/following");

  if (!onProfile) {
    steps.log("relations", `Volviendo al perfil → ${profileUrl}`);
    await page.goto(profileUrl, {
      waitUntil: "domcontentloaded",
      timeout: 90_000,
    });
    await humanPause(1500, 2500);
  }

  await page.locator("header").first().waitFor({
    state: "visible",
    timeout: 20_000,
  });
}

async function openRelationsDialog(
  page: Page,
  username: string,
  kind: RelationListKind,
  steps: ReturnType<typeof createLoginStepHandlerWithPage>,
): Promise<boolean> {
  await closeRelationsDialog(page);
  await ensureOnProfile(page, username, steps);

  const suffix = kind === "followers" ? "followers" : "following";
  const encodedUser = encodeURIComponent(username);
  const labelPattern =
    kind === "followers" ? /seguidores|followers/i : /seguidos|following/i;

  steps.log("relations", `Clic en ${suffix} (modal del perfil)`);

  const header = page.locator("header").first();
  const hrefCandidates = [
    `a[href="/${username}/${suffix}/"]`,
    `a[href="/${encodedUser}/${suffix}/"]`,
    `a[href$="/${suffix}/"]`,
    `header a[href*="/${suffix}"]`,
  ];

  for (const selector of hrefCandidates) {
    const link = header.locator(selector).first();
    if (await link.isVisible().catch(() => false)) {
      await link.scrollIntoViewIfNeeded().catch(() => {});
      await link.click({ timeout: 10_000 });
      if (await waitForRelationsDialog(page)) return true;
    }
  }

  const statRow = header
    .locator("li")
    .filter({ hasText: labelPattern })
    .first();
  if (await statRow.isVisible().catch(() => false)) {
    const innerLink = statRow.locator("a").first();
    if (await innerLink.isVisible().catch(() => false)) {
      await innerLink.click({ timeout: 10_000 });
    } else {
      await statRow.click({ timeout: 10_000 });
    }
    if (await waitForRelationsDialog(page)) return true;
  }

  const profileLink = page.getByRole("link", { name: labelPattern }).first();
  if (await profileLink.isVisible().catch(() => false)) {
    await profileLink.click({ timeout: 10_000 });
    if (await waitForRelationsDialog(page)) return true;
  }

  return false;
}

async function fetchFriendshipsPage(
  page: Page,
  userId: string,
  kind: RelationListKind,
  pagination: PaginationState,
): Promise<RelationsApiPageResult> {
  const endpoint = kind === "followers" ? "followers" : "following";
  const params = new URLSearchParams({ count: "200" });
  if (pagination.nextMaxId) params.set("max_id", pagination.nextMaxId);
  if (pagination.rankToken) params.set("rank_token", pagination.rankToken);

  const url = `${INSTAGRAM_ORIGIN}/api/v1/friendships/${userId}/${endpoint}/?${params.toString()}`;

  let response;
  try {
    response = await page.request.get(url, {
      headers: {
        Accept: "*/*",
        "X-IG-App-ID": IG_WEB_APP_ID,
        "X-Requested-With": "XMLHttpRequest",
        Referer: `${INSTAGRAM_ORIGIN}/`,
      },
    });
  } catch {
    return { page: parseRelationsPageFromApiJson(null), ok: false };
  }

  if (!response.ok()) {
    return { page: parseRelationsPageFromApiJson(null), ok: false };
  }

  try {
    const body: unknown = await response.json();
    return { page: parseRelationsPageFromApiJson(body), ok: true };
  } catch {
    return { page: parseRelationsPageFromApiJson(null), ok: false };
  }
}

type RelationsApiPageResult = {
  page: ReturnType<typeof parseRelationsPageFromApiJson>;
  ok: boolean;
};

async function paginateViaApi(
  page: Page,
  userId: string,
  kind: RelationListKind,
  collected: Map<string, InstagramRelationUser>,
  pagination: PaginationState,
  targetCount: number | null | undefined,
  steps: ReturnType<typeof createLoginStepHandlerWithPage>,
): Promise<void> {
  let state = { ...pagination };
  let failures = 0;
  let roundsWithoutGrowth = 0;

  for (let round = 0; round < 600; round++) {
    if (targetReached(collected.size, targetCount)) break;

    if (!state.nextMaxId && !state.hasMore) {
      if (!targetCount || collected.size >= targetCount * 0.95) break;
      if (roundsWithoutGrowth >= 3) break;
    }

    const { page: apiPage, ok } = await fetchFriendshipsPage(
      page,
      userId,
      kind,
      state,
    );

    if (!ok) {
      failures++;
      if (failures >= 8) break;
      await humanPause(3000, 6000);
      continue;
    }
    failures = 0;

    const before = collected.size;
    mergeIntoMap(collected, apiPage.users);
    state = {
      nextMaxId: apiPage.nextMaxId,
      rankToken: apiPage.rankToken ?? state.rankToken,
      hasMore: apiPage.hasMore,
    };

    if (collected.size > before) {
      roundsWithoutGrowth = 0;
    } else {
      roundsWithoutGrowth++;
    }

    if (!apiPage.nextMaxId && !apiPage.hasMore && apiPage.users.length === 0) {
      if (roundsWithoutGrowth >= 2) break;
    }

    if (round % 10 === 0) {
      steps.log(
        "relations",
        `API ${kind} página ${round + 1}: ${collected.size} acumulados`,
      );
    }

    await humanPause(450, 900);
  }
}

async function scrollRelationsDialog(
  page: Page,
  collected: Map<string, InstagramRelationUser>,
  targetCount: number | null | undefined,
  steps: { log: (a: string, b?: string) => void },
): Promise<void> {
  const dialog = relationsDialog(page);
  const hasDialog = await dialog.isVisible().catch(() => false);
  if (!hasDialog) {
    steps.log("relations", "Modal no visible; omitiendo scroll");
    return;
  }

  let stagnant = 0;
  let previousApiCount = collected.size;

  for (let round = 0; round < 120; round++) {
    if (targetReached(collected.size, targetCount)) {
      steps.log(
        "relations",
        `Objetivo por scroll: ${collected.size}/${targetCount ?? "?"}`,
      );
      break;
    }

    await dialog.evaluate((el) => {
      const scrollables = [...el.querySelectorAll("motion-div, div")].filter(
        (node) => node.scrollHeight > node.clientHeight + 48,
      );
      scrollables.sort((a, b) => b.scrollHeight - a.scrollHeight);
      const target = scrollables[0] ?? el;
      target.scrollTop = target.scrollHeight;
    });

    await humanPause(1100, 1600);

    const apiCount = collected.size;
    if (apiCount <= previousApiCount) {
      stagnant++;
      if (stagnant >= 8) break;
    } else {
      stagnant = 0;
      previousApiCount = apiCount;
    }
  }

  steps.log("relations", `Scroll: ${collected.size} usuarios vía API`);
}

async function collectListFromDom(
  page: Page,
  accountUsername: string,
): Promise<InstagramRelationUser[]> {
  return page.evaluate((selfUser) => {
    const reserved = new Set([
      "explore",
      "accounts",
      "direct",
      "stories",
      "reels",
      "p",
      "reel",
      "legal",
      "about",
      "privacy",
      "terms",
      "login",
      "popular",
      "tv",
      "channels",
    ]);

    const users: Array<{
      instagramPk: string;
      username: string;
      fullName: string | null;
      imageURL: string | null;
      isVerified: boolean;
      isPrivate: boolean;
    }> = [];
    const seen = new Set<string>();

    const scope =
      document.querySelector(
        'motion-dialog[role="dialog"], div[role="dialog"]',
      ) ??
      document.querySelector("main") ??
      document.body;

    const links = scope.querySelectorAll('a[href^="/"]');
    for (const a of links) {
      const href = a.getAttribute("href") ?? "";
      const m = href.match(/^\/([A-Za-z0-9._]+)\/?$/);
      if (!m) continue;
      const username = m[1]!;
      const lower = username.toLowerCase();
      if (lower === selfUser || reserved.has(lower)) continue;
      if (seen.has(lower)) continue;
      seen.add(lower);

      const img = a.querySelector("img");
      const spans = [...a.querySelectorAll("span")];
      const fullName =
        spans
          .find((s) => {
            const t = s.textContent?.trim() ?? "";
            return t.length > 0 && !t.startsWith("@");
          })
          ?.textContent?.trim() ?? null;

      users.push({
        instagramPk: lower,
        username,
        fullName,
        imageURL: img?.getAttribute("src") ?? null,
        isVerified: Boolean(
          a.querySelector(
            'svg[aria-label*="Verified"], svg[aria-label*="Verificad"]',
          ),
        ),
        isPrivate: false,
      });
    }
    return users;
  }, accountUsername.toLowerCase());
}

async function fetchRelationList(
  page: Page,
  username: string,
  kind: RelationListKind,
  steps: ReturnType<typeof createLoginStepHandlerWithPage>,
  options: {
    instagramPk: string | null;
    targetCount: number | null | undefined;
    maxPerList: number;
  },
): Promise<InstagramRelationUser[]> {
  const pathSuffix = kind === "followers" ? "followers" : "following";
  const collected = new Map<string, InstagramRelationUser>();
  let userId = options.instagramPk?.trim() || null;
  let pagination: PaginationState = {
    nextMaxId: null,
    rankToken: null,
    hasMore: true,
  };

  const onResponse = async (res: Response) => {
    if (!isRelationsApiResponse(res, kind)) return;
    const idFromUrl = userIdFromFriendshipsUrl(res.url());
    if (idFromUrl) userId = idFromUrl;

    try {
      const body: unknown = await res.json();
      const apiPage = parseRelationsPageFromApiJson(body);
      mergeIntoMap(collected, apiPage.users);
      if (apiPage.nextMaxId) pagination.nextMaxId = apiPage.nextMaxId;
      if (apiPage.rankToken) pagination.rankToken = apiPage.rankToken;
      pagination.hasMore = apiPage.hasMore;
    } catch {
      /* respuesta no JSON */
    }
  };
  page.on("response", onResponse);

  const opened = await openRelationsDialog(page, username, kind, steps);
  if (!opened) {
    await steps.screenshot(`relations-no-dialog-${pathSuffix}`);
    page.off("response", onResponse);
    throw new Error(
      `No se abrió el modal de ${pathSuffix}. Instagram requiere clic en el perfil; revisa la captura en debug.`,
    );
  }

  await humanPause(1500, 2000);
  await scrollRelationsDialog(page, collected, options.targetCount, steps);

  mergeIntoMap(collected, await collectListFromDom(page, username));

  page.off("response", onResponse);
  await closeRelationsDialog(page);

  if (userId && /^\d+$/.test(userId)) {
    steps.log(
      "relations",
      `Paginación API ${pathSuffix} (user ${userId}, ${collected.size} previos)`,
    );
    await paginateViaApi(
      page,
      userId,
      kind,
      collected,
      pagination,
      options.targetCount,
      steps,
    );
  } else {
    steps.log("relations", `Sin user id numérico; solo datos del modal`);
  }

  let merged = [...collected.values()];
  merged = filterOwnUsername(merged, username);

  if (merged.length > options.maxPerList) {
    merged = merged.slice(0, options.maxPerList);
  }

  const target = options.targetCount ?? 0;
  if (target > 0 && merged.length < target * 0.5) {
    steps.log(
      "relations",
      `Advertencia: ${merged.length}/${target} ${pathSuffix} (lista incompleta)`,
    );
  }

  steps.log("relations", `${pathSuffix}: ${merged.length} usuarios`);
  return merged;
}

export async function fetchInstagramRelationsViaBrowser(
  options: FetchInstagramRelationsViaBrowserOptions,
): Promise<FetchInstagramRelationsResult> {
  const profileDir = path.join(
    process.cwd(),
    ".automation-profiles",
    options.accountId,
  );
  const debugDir = path.join(process.cwd(), ".automation-profiles", "debug");
  const headless = options.headless ?? resolveHeadless();
  const maxPerList = options.maxPerList ?? 25_000;

  console.log(
    `  sync relaciones → @${options.username} (${headless ? "headless" : "headed"})`,
  );

  const context = await launchHumanBrowser({
    userDataDir: profileDir,
    headless,
    proxy: options.proxy,
  });

  try {
    const page = context.pages()[0] ?? (await context.newPage());
    page.setDefaultTimeout(60_000);
    const stepHandler = createLoginStepHandlerWithPage(
      page,
      options.username,
      debugDir,
    );

    const profileUrl = `${INSTAGRAM_ORIGIN}/${encodeURIComponent(options.username)}/`;
    stepHandler.log("relations", `Perfil → ${profileUrl}`);
    await page.goto(profileUrl, {
      waitUntil: "domcontentloaded",
      timeout: 90_000,
    });
    await humanPause(2000, 3000);

    let surface = await detectInstagramSurface(page);
    if (surface === "tablet_promo") {
      await recoverInstagramSurface(page, stepHandler);
      surface = await detectInstagramSurface(page);
    }
    if (surface === "login") {
      throw new Error(
        "Sesión de Instagram expirada. Vuelve a iniciar sesión desde la página principal.",
      );
    }

    let instagramPk = options.instagramPk?.trim() || null;
    if (!instagramPk) {
      instagramPk = await readInstagramPkFromPage(page);
      if (instagramPk) {
        stepHandler.log("relations", `PK desde perfil: ${instagramPk}`);
      }
    }

    const followers = await fetchRelationList(
      page,
      options.username,
      "followers",
      stepHandler,
      {
        instagramPk,
        targetCount: options.expectedFollowersCount,
        maxPerList,
      },
    );
    await humanPause(2000, 3500);

    const following = await fetchRelationList(
      page,
      options.username,
      "following",
      stepHandler,
      {
        instagramPk,
        targetCount: options.expectedFollowingCount,
        maxPerList,
      },
    );

    if (followers.length === 0 && following.length === 0) {
      await stepHandler.screenshot(`relations-empty-${Date.now()}`);
      throw new Error(
        "No se pudieron leer seguidores ni seguidos. Revisa la captura en .automation-profiles/debug/.",
      );
    }

    await stepHandler.screenshot("relations-sync-ok");
    return { followers, following };
  } finally {
    await humanPause(300, 600);
    await context.close();
  }
}
