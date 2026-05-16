import type { BrowserContext, Locator, Page } from "playwright";
import { humanClickLocator, humanPause, humanTypeLocator } from "./human";
import { submitInstagramTwoFactor } from "./instagram-two-factor";
import type { LoginStepHandler } from "./login-steps";

const LOGIN_URL = "https://www.instagram.com/accounts/login/";
const INSTAGRAM_ORIGIN = "https://www.instagram.com";

export type InstagramLoginResult =
  | { ok: true; cookies: Awaited<ReturnType<BrowserContext["cookies"]>> }
  | {
      ok: false;
      code:
        | "invalid_credentials"
        | "challenge_required"
        | "two_factor_required"
        | "timeout"
        | "login_form_not_found"
        | "unknown";
      message: string;
      checkpointUrl?: string;
    };

export type AttemptInstagramLoginOptions = {
  steps?: LoginStepHandler;
  /** Si está definido, al llegar a 2FA se envía automáticamente a Instagram. */
  twoFactorCode?: string;
};

const DEFAULT_MANUAL_2FA_WAIT_MS = 5 * 60 * 1000;

/** Solo si MANUAL_2FA=true: esperar en el navegador (legacy). Por defecto la UI envía el código. */
export function shouldWaitForManualVerification(): boolean {
  return process.env.MANUAL_2FA === "true";
}

function manualWaitMs(): number {
  const n = Number.parseInt(
    process.env.MANUAL_2FA_WAIT_MS ?? String(DEFAULT_MANUAL_2FA_WAIT_MS),
    10,
  );
  return Number.isFinite(n) && n > 0 ? n : DEFAULT_MANUAL_2FA_WAIT_MS;
}

async function extractSessionIfLoggedIn(
  page: Page,
  steps: LoginStepHandler,
): Promise<InstagramLoginResult | null> {
  const cookies = await page.context().cookies(INSTAGRAM_ORIGIN);
  const hasSession = cookies.some((c) => c.name === "sessionid" && c.value);
  const url = page.url();
  if (!hasSession && !isLoggedInUrl(url)) {
    return null;
  }
  if (hasSession) {
    steps.log("success", "sessionid detectada");
    await steps.screenshot("10-success");
    return { ok: true, cookies };
  }
  return null;
}

async function waitForManualVerification(
  page: Page,
  steps: LoginStepHandler,
  kind: "two_factor" | "challenge",
): Promise<InstagramLoginResult> {
  const waitMs = manualWaitMs();
  const minutes = Math.round(waitMs / 60_000);

  steps.log(
    "manual_2fa",
    `Completa la verificación (${kind}) en el navegador.`,
  );
  console.log("");
  console.log("  ┌─────────────────────────────────────────────────────────┐");
  console.log("  │  Completa el código 2FA / verificación en Chromium      │");
  console.log(
    `  │  Tienes ~${minutes} min. El worker detecta la sesión solo.   │`,
  );
  console.log("  └─────────────────────────────────────────────────────────┘");
  console.log("");

  const deadline = Date.now() + waitMs;
  let lastUrl = "";
  while (Date.now() < deadline) {
    const url = page.url();
    if (url !== lastUrl) {
      steps.log("manual_wait", url);
      lastUrl = url;
    }
    const session = await extractSessionIfLoggedIn(page, steps);
    if (session) {
      return session;
    }
    await page.waitForTimeout(1000);
  }

  await steps.screenshot("manual-timeout");
  const code =
    kind === "two_factor" ? "two_factor_required" : "challenge_required";
  return {
    ok: false,
    code,
    message:
      kind === "two_factor"
        ? "Tiempo agotado esperando el código 2FA en el navegador."
        : "Tiempo agotado esperando la verificación de Instagram.",
  };
}

async function firstVisible(
  candidates: Locator[],
  timeoutMs = 20_000,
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

function usernameCandidates(page: Page): Locator[] {
  return [
    page.locator('input[name="username"]'),
    page.getByPlaceholder(
      /móvil|mobile|username|usuario|correo|email|teléfono|phone/i,
    ),
    page.getByLabel(/móvil|mobile|username|usuario|correo|email/i),
    page.locator('input[autocomplete="username"]'),
    page.locator("form").locator('input[type="text"]').first(),
  ];
}

function passwordCandidates(page: Page): Locator[] {
  return [
    page.locator('input[name="password"]'),
    page.getByPlaceholder(/contraseña|password/i),
    page.getByLabel(/contraseña|password/i),
    page.locator('input[type="password"]'),
    page.locator('input[autocomplete="current-password"]'),
  ];
}

function submitCandidates(page: Page): Locator[] {
  return [
    page.getByRole("button", { name: /^iniciar sesión$/i }),
    page.getByRole("button", { name: /^log in$/i }),
    page.locator('button[type="submit"]'),
  ];
}

async function dismissCookieBanner(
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
  steps.log("cookies", "Sin banner de cookies");
}

async function isTabletPromoPage(page: Page): Promise<boolean> {
  return page
    .getByText(/aplicación para tabletas|tablet application|abrir instagram/i)
    .first()
    .isVisible({ timeout: 2000 })
    .catch(() => false);
}

async function clickLoginEntry(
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

/** Landing tablet / home sin inputs: abrir formulario de login. */
async function navigateToLoginForm(
  page: Page,
  steps: LoginStepHandler,
): Promise<boolean> {
  const userField = await firstVisible(usernameCandidates(page), 4_000);
  if (userField) {
    steps.log("form", "Formulario de login ya visible");
    return true;
  }

  if (await isTabletPromoPage(page)) {
    steps.log("tablet_promo", "Página promo tablet detectada");
    await steps.screenshot("tablet-promo");
  }

  await clickLoginEntry(page, steps);

  let found = await firstVisible(usernameCandidates(page), 12_000);
  if (found) {
    steps.log("form", "Formulario visible tras enlace de login");
    return true;
  }

  return false;
}

async function openLoginForm(
  page: Page,
  steps: LoginStepHandler,
): Promise<boolean> {
  steps.log("navigate", LOGIN_URL);
  await page.goto(LOGIN_URL, {
    waitUntil: "domcontentloaded",
    timeout: 90_000,
  });
  await humanPause(1200, 2000);
  await steps.screenshot("01-after-goto");

  await dismissCookieBanner(page, steps);
  await steps.screenshot("02-after-cookies");

  if (await navigateToLoginForm(page, steps)) {
    await steps.screenshot("03-form-ready");
    return true;
  }

  steps.log("retry", "Limpiando cookies y reintentando URL de login");
  await page.context().clearCookies();
  await page.goto(LOGIN_URL, {
    waitUntil: "domcontentloaded",
    timeout: 90_000,
  });
  await humanPause(1200, 2000);
  await steps.screenshot("04-after-clear-cookies");

  await dismissCookieBanner(page, steps);

  if (await navigateToLoginForm(page, steps)) {
    await steps.screenshot("05-form-ready-retry");
    return true;
  }

  steps.log("retry", "Probando /accounts/login/?next=/");
  await page.goto(`${LOGIN_URL}?next=/`, {
    waitUntil: "domcontentloaded",
    timeout: 90_000,
  });
  await humanPause(1200, 2000);
  await steps.screenshot("06-alt-url");

  if (await navigateToLoginForm(page, steps)) {
    return true;
  }

  await steps.screenshot("07-form-not-found");
  return false;
}

async function detectLoginFailure(page: Page): Promise<string | null> {
  const body = await page
    .locator("body")
    .innerText()
    .catch(() => "");
  const lower = body.toLowerCase();
  if (
    lower.includes("password was incorrect") ||
    (lower.includes("contraseña") && lower.includes("incorrect")) ||
    lower.includes("sorry, your password") ||
    lower.includes("usuario no encontrado") ||
    lower.includes("doesn't match")
  ) {
    return "Usuario o contraseña incorrectos.";
  }
  return null;
}

function isLoggedInUrl(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.hostname !== "www.instagram.com" && u.hostname !== "instagram.com") {
      return false;
    }
    const path = u.pathname;
    if (path.startsWith("/accounts/login")) return false;
    if (path.startsWith("/challenge")) return false;
    if (path.startsWith("/auth_platform")) return false;
    if (path.startsWith("/two_factor")) return false;
    return (
      path === "/" ||
      path.startsWith("/direct") ||
      path.startsWith("/explore") ||
      path.startsWith("/reels") ||
      path.startsWith("/stories")
    );
  } catch {
    return false;
  }
}

export async function attemptInstagramLogin(
  page: Page,
  username: string,
  password: string,
  options: AttemptInstagramLoginOptions = {},
): Promise<InstagramLoginResult> {
  const steps =
    options.steps ??
    ({
      log: () => {},
      screenshot: async () => {},
    } satisfies LoginStepHandler);

  const formReady = await openLoginForm(page, steps);
  if (!formReady) {
    return {
      ok: false,
      code: "login_form_not_found",
      message:
        "No se encontró el formulario de login (p. ej. landing de tablet). Revisa capturas en .automation-profiles/debug/.",
    };
  }

  steps.log("credentials", `Usuario @${username}`);
  const userField = await firstVisible(usernameCandidates(page));
  const passField = await firstVisible(passwordCandidates(page));
  if (!userField || !passField) {
    await steps.screenshot("fields-missing");
    return {
      ok: false,
      code: "login_form_not_found",
      message: "Campos de usuario o contraseña no visibles.",
    };
  }

  await humanTypeLocator(userField, username);
  await humanPause(300, 700);
  await humanTypeLocator(passField, password);
  await humanPause(400, 900);
  await steps.screenshot("08-filled");

  const submit = await firstVisible(submitCandidates(page), 8_000);
  steps.log(
    "submit",
    submit ? "Clic en Iniciar sesión" : "Enter en contraseña",
  );
  if (submit) {
    await humanClickLocator(submit);
  } else {
    await passField.press("Enter");
  }
  await steps.screenshot("09-after-submit");

  const deadline = Date.now() + 90_000;
  let lastWaitUrl = "";
  while (Date.now() < deadline) {
    const url = page.url();
    if (url !== lastWaitUrl) {
      steps.log("wait", url);
      lastWaitUrl = url;
    }

    if (url.includes("/challenge") || url.includes("/auth_platform")) {
      await steps.screenshot("challenge");
      if (shouldWaitForManualVerification()) {
        return waitForManualVerification(page, steps, "challenge");
      }
      return {
        ok: false,
        code: "challenge_required",
        message: "Instagram solicita verificación adicional (challenge).",
      };
    }
    if (url.includes("/two_factor")) {
      await steps.screenshot("two-factor");
      if (options.twoFactorCode) {
        return submitInstagramTwoFactor(
          page,
          options.twoFactorCode,
          url,
          steps,
        );
      }
      if (shouldWaitForManualVerification()) {
        return waitForManualVerification(page, steps, "two_factor");
      }
      return {
        ok: false,
        code: "two_factor_required",
        message: "Introduce el código 2FA en Nicogram.",
        checkpointUrl: url,
      };
    }

    const failure = await detectLoginFailure(page);
    if (failure) {
      await steps.screenshot("invalid-credentials");
      return {
        ok: false,
        code: "invalid_credentials",
        message: failure,
      };
    }

    if (isLoggedInUrl(url)) {
      await humanPause(1000, 2000);
      const session = await extractSessionIfLoggedIn(page, steps);
      if (session) {
        return session;
      }
    }

    await page.waitForTimeout(800);
  }

  const cookies = await page.context().cookies(INSTAGRAM_ORIGIN);
  if (cookies.some((c) => c.name === "sessionid" && c.value)) {
    return { ok: true, cookies };
  }

  await steps.screenshot("timeout");
  return {
    ok: false,
    code: "timeout",
    message: "Tiempo de espera agotado esperando confirmación de sesión.",
  };
}
