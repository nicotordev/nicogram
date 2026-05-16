import type { Locator, Page } from "playwright";
import { humanClickLocator, humanPause, humanTypeLocator } from "./human";
import {
  detectInstagramSurface,
  recoverInstagramSurface,
} from "./instagram-landing";
import type { InstagramLoginResult } from "./instagram-login";
import type { LoginStepHandler } from "./login-steps";

const INSTAGRAM_ORIGIN = "https://www.instagram.com";
const TWO_FACTOR_FALLBACK =
  "https://www.instagram.com/accounts/login/two_factor/";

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

function codeCandidates(page: Page): Locator[] {
  return [
    page.locator('input[name="verificationCode"]'),
    page.locator('input[name="security_code"]'),
    page.getByPlaceholder(/código|code|security|seguridad/i),
    page.getByLabel(/código|code|security|seguridad|autenticación/i),
    page.locator('input[autocomplete="one-time-code"]'),
    page.locator('input[inputmode="numeric"]'),
    page.locator('input[type="tel"]'),
    page.locator('input[maxlength="6"]'),
    page.locator('input[maxlength="8"]'),
    page.locator('form input[type="text"]'),
  ];
}

function confirmCandidates(page: Page): Locator[] {
  return [
    page.getByRole("button", {
      name: /confirm|confirmar|continuar|verify|siguiente|next/i,
    }),
    page.locator('button[type="submit"]'),
  ];
}

async function extractSession(
  page: Page,
  steps: LoginStepHandler,
): Promise<InstagramLoginResult | null> {
  const cookies = await page.context().cookies(INSTAGRAM_ORIGIN);
  if (cookies.some((c) => c.name === "sessionid" && c.value)) {
    steps.log("success", "sessionid tras 2FA");
    await steps.screenshot("2fa-success");
    return { ok: true, cookies };
  }
  return null;
}

async function selectAuthenticatorApp(
  page: Page,
  steps: LoginStepHandler,
): Promise<void> {
  const options = [
    page.getByRole("button", {
      name: /authentication app|aplicación de autenticación|app de autenticación|código de seguridad/i,
    }),
    page.getByText(/authentication app|aplicación de autenticación/i),
    page.locator('div[role="button"]').filter({
      hasText: /authentication app|aplicación de autenticación/i,
    }),
  ];
  for (const loc of options) {
    const el = loc.first();
    if (await el.isVisible({ timeout: 1500 }).catch(() => false)) {
      steps.log("2fa_method", "Seleccionando app de autenticación");
      await humanClickLocator(el);
      await humanPause(600, 1200);
      return;
    }
  }
}

export type SubmitInstagramTwoFactorOptions = {
  /** No navegar si el formulario 2FA ya está en pantalla (p. ej. tras login). */
  preferCurrentPage?: boolean;
};

async function hasVisibleCodeField(
  page: Page,
  timeoutMs = 3_000,
): Promise<boolean> {
  return (await firstVisible(codeCandidates(page), timeoutMs)) !== null;
}

function dedupeUrls(urls: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of urls) {
    try {
      const normalized = new URL(raw).href;
      if (seen.has(normalized)) continue;
      seen.add(normalized);
      out.push(raw);
    } catch {
      /* skip invalid */
    }
  }
  return out;
}

async function ensureTwoFactorScreen(
  page: Page,
  checkpointUrl: string | null,
  steps: LoginStepHandler,
  options?: SubmitInstagramTwoFactorOptions,
): Promise<boolean> {
  await selectAuthenticatorApp(page, steps);
  if (options?.preferCurrentPage && (await hasVisibleCodeField(page, 2_000))) {
    steps.log("2fa_ready", "Formulario 2FA ya visible");
    return true;
  }

  const urls = dedupeUrls(
    [
      checkpointUrl,
      TWO_FACTOR_FALLBACK,
      `${INSTAGRAM_ORIGIN}/accounts/login/two_factor/?next=/`,
    ].filter((u): u is string => Boolean(u?.startsWith("http"))),
  );

  for (const url of urls) {
    if (options?.preferCurrentPage && page.url() === url) {
      if (await hasVisibleCodeField(page, 2_000)) {
        return true;
      }
    }
    steps.log("2fa_navigate", url);
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 90_000 });
    await humanPause(1200, 2000);

    const surface = await recoverInstagramSurface(page, steps);
    await steps.screenshot("2fa-after-navigate");

    if (surface === "login") {
      steps.log(
        "2fa_checkpoint_expired",
        "Checkpoint redirigió al login (sesión parcial caducada)",
      );
      return false;
    }

    await selectAuthenticatorApp(page, steps);
    if (await hasVisibleCodeField(page, 8_000)) {
      return true;
    }

    if (surface === "tablet_promo" || surface === "other") {
      steps.log("2fa_no_form", `Sin formulario 2FA tras goto (${surface})`);
    }
  }

  return false;
}

/** Checkpoint caducado o landing tablet sin sesión 2FA activa. */
export async function isTwoFactorCheckpointExpired(
  page: Page,
): Promise<boolean> {
  const surface = await detectInstagramSurface(page);
  if (surface === "login" || surface === "tablet_promo") {
    return true;
  }
  const url = page.url();
  return (
    url.includes("/accounts/login") &&
    !url.includes("/two_factor") &&
    !url.includes("/challenge")
  );
}

async function fillTwoFactorCode(
  page: Page,
  code: string,
  steps: LoginStepHandler,
): Promise<boolean> {
  const slots = page.locator(
    'input[inputmode="numeric"], input[autocomplete="one-time-code"], input[maxlength="1"]',
  );
  const slotCount = await slots.count();
  if (slotCount >= 6 && slotCount <= 8) {
    steps.log("2fa_type", `${slotCount} casillas OTP`);
    for (let i = 0; i < Math.min(code.length, slotCount); i++) {
      await slots.nth(i).fill(code[i]!);
      await humanPause(80, 180);
    }
    return true;
  }

  const field = await firstVisible(codeCandidates(page), 12_000);
  if (!field) {
    return false;
  }
  steps.log("2fa_type", `${code.length} dígitos (campo único)`);
  await field.fill("");
  await humanTypeLocator(field, code);
  return true;
}

export async function submitInstagramTwoFactor(
  page: Page,
  rawCode: string,
  checkpointUrl: string | null,
  steps: LoginStepHandler,
  options?: SubmitInstagramTwoFactorOptions,
): Promise<InstagramLoginResult> {
  const code = rawCode.replace(/\D/g, "");
  if (code.length < 6 || code.length > 8) {
    return {
      ok: false,
      code: "unknown",
      message: "El código 2FA debe tener entre 6 y 8 dígitos.",
    };
  }

  const ready = await ensureTwoFactorScreen(
    page,
    checkpointUrl,
    steps,
    options,
  );
  await steps.screenshot("2fa-page");
  if (!ready) {
    await steps.screenshot("2fa-no-field");
    return {
      ok: false,
      code: "login_form_not_found",
      message:
        "No se encontró la pantalla 2FA. Usa «Reintentar login» y vuelve a enviar el código.",
    };
  }

  const filled = await fillTwoFactorCode(page, code, steps);
  if (!filled) {
    return {
      ok: false,
      code: "login_form_not_found",
      message: "No se pudo escribir el código en el formulario 2FA.",
    };
  }

  await humanPause(300, 600);
  await steps.screenshot("2fa-filled");

  const confirm = await firstVisible(confirmCandidates(page), 6_000);
  if (confirm) {
    await humanClickLocator(confirm);
  } else {
    await page.keyboard.press("Enter");
  }
  await steps.screenshot("2fa-submitted");

  const deadline = Date.now() + 60_000;
  let lastUrl = "";
  while (Date.now() < deadline) {
    const url = page.url();
    if (url !== lastUrl) {
      steps.log("2fa_wait", url);
      lastUrl = url;
    }
    const session = await extractSession(page, steps);
    if (session) {
      return session;
    }
    await page.waitForTimeout(800);
  }

  const body = await page
    .locator("body")
    .innerText()
    .catch(() => "");
  if (/incorrect|incorrecto|invalid|no es correcto/i.test(body)) {
    return {
      ok: false,
      code: "invalid_credentials",
      message: "Código 2FA incorrecto.",
    };
  }

  return {
    ok: false,
    code: "timeout",
    message: "Tiempo agotado tras enviar el código 2FA.",
  };
}
