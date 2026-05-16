import { chromium, type BrowserContext } from "playwright";
import UserAgent from "user-agents";

export type LaunchHumanBrowserOptions = {
  userDataDir?: string;
  headless?: boolean;
  proxy?: {
    server: string;
    username?: string;
    password?: string;
  };
};

const CHROMIUM_ARGS = [
  "--disable-dev-shm-usage",
  "--no-sandbox",
  "--disable-setuid-sandbox",
];

/** Viewport fijo escritorio (evita landing «app para tabletas»). */
const DESKTOP_VIEWPORT = { width: 1366, height: 768 };

export function resolveHeadless(): boolean {
  if (process.env.AUTOMATION_HEADLESS === "true") return true;
  if (process.env.AUTOMATION_HEADLESS === "false") return false;
  return !process.env.DISPLAY;
}

export async function launchHumanBrowser(
  options: LaunchHumanBrowserOptions = {},
): Promise<BrowserContext> {
  const ua =
    process.env.AUTOMATION_USER_AGENT ??
    new UserAgent({ deviceCategory: "desktop", platform: "Win32" }).toString();
  const profileDir =
    options.userDataDir ?? `${process.cwd()}/.automation-profiles/default`;
  const headless = options.headless ?? resolveHeadless();

  return chromium.launchPersistentContext(profileDir, {
    headless,
    args: CHROMIUM_ARGS,
    viewport: DESKTOP_VIEWPORT,
    screen: DESKTOP_VIEWPORT,
    isMobile: false,
    hasTouch: false,
    deviceScaleFactor: 1,
    userAgent: ua,
    locale: "es-ES",
    timezoneId: "Europe/Madrid",
    proxy: options.proxy,
    slowMo: 30,
    ignoreHTTPSErrors: true,
  });
}
