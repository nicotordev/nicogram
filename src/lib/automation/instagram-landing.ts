import type { Locator, Page } from "playwright";
import { humanClickLocator, humanPause } from "./human";
import type { LoginStepHandler } from "./login-steps";

export type InstagramSurface =
  | "two_factor"
  | "login"
  | "tablet_promo"
  | "other";

async function firstVisible(
  candidates: Locator[],
  timeoutMs = 3_000,
): Promise<Locator | null> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    for (const loc of candidates) {
      if (
        await loc
          .first()
          .isVisible()
          .catch(() => false)
      ) {
        return loc.first();
      }
    }
    await new Promise((r) => setTimeout(r, 350));
  }
  return null;
}

function twoFactorCodeCandidates(page: Page): Locator[] {
  return [
    page.locator('input[name="verificationCode"]'),
    page.locator('input[name="security_code"]'),
    page.getByPlaceholder(/código|code|security|seguridad/i),
    page.locator('input[autocomplete="one-time-code"]'),
    page.locator('input[inputmode="numeric"]'),
    page.locator('input[maxlength="6"]'),
    page.locator('input[maxlength="8"]'),
  ];
}

function loginUsernameCandidates(page: Page): Locator[] {
  return [
    page.locator('input[name="username"]'),
    page.getByPlaceholder(
      /móvil|mobile|username|usuario|correo|email|teléfono|phone/i,
    ),
    page.locator('input[autocomplete="username"]'),
  ];
}

export async function dismissCookieBanner(
  page: Page,
  steps: LoginStepHandler,
): Promise<void> {
  const candidates = [
    page.getByRole("button", { name: /allow all cookies|permitir todas/i }),
    page.locator('[data-testid="cookie-policy-banner-accept"]'),
  ];
  for (const loc of candidates) {
    const btn = loc.first();
    if (await btn.isVisible({ timeout: 2000 }).catch(() => false)) {
      steps.log("cookies", "Aceptando banner de cookies");
      await humanClickLocator(btn);
      await humanPause(400, 900);
      await steps.screenshot("cookies-accepted");
      return;
    }
  }
}

export async function isTabletPromoPage(page: Page): Promise<boolean> {
  return page
    .getByText(
      /aplicación para tabletas|tablet application|abrir instagram|momentos cotidianos de tus mejores amigos/i,
    )
    .first()
    .isVisible({ timeout: 2000 })
    .catch(() => false);
}

export async function clickLoginEntry(
  page: Page,
  steps: LoginStepHandler,
): Promise<boolean> {
  const entryCandidates: Locator[] = [
    page.locator('a[href*="/accounts/login"]'),
    page.getByRole("link", { name: /iniciar sesión/i }),
    page.getByRole("link", { name: /log in/i }),
    page.getByText(/iniciar sesión o registrarte/i),
    page.getByText(/log in or sign up/i),
    page.locator("a, button, [role='button']").filter({
      hasText: /iniciar sesión|log in/i,
    }),
  ];

  for (const loc of entryCandidates) {
    const el = loc.first();
    if (!(await el.isVisible({ timeout: 2000 }).catch(() => false))) {
      continue;
    }
    const label = (await el.innerText().catch(() => "")).trim() || "login";
    steps.log("login_link", `Clic en «${label.slice(0, 60)}»`);
    await humanClickLocator(el);
    await humanPause(1000, 1800);
    await steps.screenshot("after-login-link");
    return true;
  }
  steps.log("login_link", "No se encontró enlace «Iniciar sesión»");
  return false;
}

export async function detectInstagramSurface(
  page: Page,
): Promise<InstagramSurface> {
  if (page.url().includes("/two_factor")) {
    if (await firstVisible(twoFactorCodeCandidates(page), 1_500)) {
      return "two_factor";
    }
  }
  if (await firstVisible(twoFactorCodeCandidates(page), 1_500)) {
    return "two_factor";
  }
  if (await firstVisible(loginUsernameCandidates(page), 1_500)) {
    return "login";
  }
  if (await isTabletPromoPage(page)) {
    return "tablet_promo";
  }
  return "other";
}

/** Tras un goto: cookies, salir de la landing tablet y detectar login vs 2FA. */
export async function recoverInstagramSurface(
  page: Page,
  steps: LoginStepHandler,
): Promise<InstagramSurface> {
  await dismissCookieBanner(page, steps);

  let surface = await detectInstagramSurface(page);
  if (surface === "tablet_promo") {
    steps.log("tablet_promo", "Landing tablet detectada");
    await steps.screenshot("tablet-promo");
    await clickLoginEntry(page, steps);
    await humanPause(800, 1400);
    surface = await detectInstagramSurface(page);
  }

  return surface;
}
