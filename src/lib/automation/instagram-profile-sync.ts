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
import {
  extractProfileFromDom,
  extractProfilePictureFromDom,
} from "@/lib/automation/instagram-profile-dom";
import { createLoginStepHandlerWithPage } from "@/lib/automation/login-steps";
import {
  domExtractToProfile,
  mergeProfileSync,
  normalizeInstagramImageUrl,
  parseProfileFromApiJson,
  parseProfileFromHtml,
  type InstagramProfileSync,
} from "@/lib/instagram-profile";
import { cacheInstagramImageFromBrowser } from "@/lib/instagram-image-cache";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import type { Page, Response } from "playwright";

const INSTAGRAM_ORIGIN = "https://www.instagram.com";

const PROFILE_API =
  /web_profile_info|\/api\/v1\/users\/[^/]+\/info\/|graphql\/query/;

function isProfileApiResponse(res: Response): boolean {
  if (res.status() !== 200) return false;
  const url = res.url();
  if (!PROFILE_API.test(url)) return false;
  if (url.includes("graphql") && !url.includes("query")) return false;
  return true;
}

async function tryParseProfileResponse(
  res: Response,
): Promise<Partial<InstagramProfileSync> | null> {
  try {
    const body: unknown = await res.json();
    return parseProfileFromApiJson(body);
  } catch {
    return null;
  }
}

async function readProfileFromPageHtml(
  page: Page,
): Promise<Partial<InstagramProfileSync> | null> {
  const html = await page.content();
  return parseProfileFromHtml(html);
}

export type FetchInstagramProfileViaBrowserOptions = {
  accountId: string;
  username: string;
  proxy?: LaunchHumanBrowserOptions["proxy"];
  headless?: boolean;
};

export async function fetchInstagramProfileViaBrowser(
  options: FetchInstagramProfileViaBrowserOptions,
): Promise<InstagramProfileSync> {
  const profileDir = path.join(
    process.cwd(),
    ".automation-profiles",
    options.accountId,
  );
  const debugDir = path.join(process.cwd(), ".automation-profiles", "debug");
  const headless = options.headless ?? resolveHeadless();
  const profileUrl = `${INSTAGRAM_ORIGIN}/${encodeURIComponent(options.username)}/`;

  console.log(
    `  sync perfil → @${options.username} (${headless ? "headless" : "headed"})`,
  );

  const context = await launchHumanBrowser({
    userDataDir: profileDir,
    headless,
    proxy: options.proxy,
  });

  try {
    const page = context.pages()[0] ?? (await context.newPage());
    page.setDefaultTimeout(60_000);
    const steps = createLoginStepHandlerWithPage(
      page,
      options.username,
      debugDir,
    );

    const apiSnapshots: Partial<InstagramProfileSync>[] = [];
    const onApiResponse = async (res: Response) => {
      if (!isProfileApiResponse(res)) return;
      const parsed = await tryParseProfileResponse(res);
      if (parsed) apiSnapshots.push(parsed);
    };
    page.on("response", onApiResponse);

    const firstApi = page
      .waitForResponse(isProfileApiResponse, { timeout: 45_000 })
      .then((res) => tryParseProfileResponse(res))
      .catch(() => null);

    steps.log("navigate", profileUrl);
    await page.goto(profileUrl, {
      waitUntil: "domcontentloaded",
      timeout: 90_000,
    });
    await humanPause(2000, 3000);

    let surface = await detectInstagramSurface(page);
    if (surface === "tablet_promo") {
      await recoverInstagramSurface(page, steps);
      surface = await detectInstagramSurface(page);
    }

    if (surface === "login") {
      await steps.screenshot("sync-session-expired");
      throw new Error(
        "Sesión de Instagram expirada. Vuelve a iniciar sesión desde la página principal.",
      );
    }

    const sources: Array<Partial<InstagramProfileSync> | null> = [];

    const fromFirstApi = await firstApi;
    if (fromFirstApi) {
      steps.log("sync", "Perfil desde API inicial");
      sources.push(fromFirstApi);
    }

    await humanPause(1500, 2500);
    sources.push(await readProfileFromPageHtml(page));

    const avatarUrl = normalizeInstagramImageUrl(
      await extractProfilePictureFromDom(page, options.username),
    );
    if (avatarUrl) {
      sources.push({ imageURL: avatarUrl });
    }

    const domPartial = domExtractToProfile(
      await extractProfileFromDom(page, options.username),
    );
    if (domPartial.media?.length || domPartial.followersCount) {
      steps.log("sync", "Perfil desde DOM visible");
    }
    sources.push(domPartial);

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await humanPause(2000, 3000);

    sources.push(await readProfileFromPageHtml(page));
    sources.push(
      domExtractToProfile(await extractProfileFromDom(page, options.username)),
    );

    sources.push(...apiSnapshots);

    let profile = mergeProfileSync(...sources);

    if (profile.media.length === 0) {
      steps.log("sync", "Esperando grid de publicaciones");
      await page
        .locator('a[href*="/p/"], a[href*="/reel/"]')
        .first()
        .waitFor({ state: "visible", timeout: 15_000 })
        .catch(() => {});
      sources.push(
        domExtractToProfile(
          await extractProfileFromDom(page, options.username),
        ),
      );
      profile = mergeProfileSync(...sources);
    }

    page.off("response", onApiResponse);

    if (
      !profile.biography &&
      profile.followersCount === 0 &&
      profile.media.length === 0
    ) {
      await mkdir(debugDir, { recursive: true });
      const shot = path.join(
        debugDir,
        `${options.accountId}-sync-${Date.now()}.png`,
      );
      await page.screenshot({ path: shot, fullPage: true });
      throw new Error(
        "No se pudo leer el perfil en el navegador. Revisa la captura en .automation-profiles/debug/.",
      );
    }

    profile = await cacheProfileImages(page.request, options.accountId, profile);

    await steps.screenshot("sync-profile-ok");
    return profile;
  } finally {
    await humanPause(300, 600);
    await context.close();
  }
}

async function cacheProfileImages(
  request: Page["request"],
  accountId: string,
  profile: InstagramProfileSync,
): Promise<InstagramProfileSync> {
  const imageURL = profile.imageURL
    ? await cacheInstagramImageFromBrowser(
        request,
        accountId,
        profile.imageURL,
      )
    : null;

  const media = await Promise.all(
    profile.media.map(async (item) => {
      if (!item.thumbnailUrl) return item;
      const thumbnailUrl = await cacheInstagramImageFromBrowser(
        request,
        accountId,
        item.thumbnailUrl,
      );
      return thumbnailUrl ? { ...item, thumbnailUrl } : item;
    }),
  );

  return {
    ...profile,
    imageURL: imageURL ?? profile.imageURL,
    media,
  };
}
