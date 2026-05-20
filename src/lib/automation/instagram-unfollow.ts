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
import type { WorkflowTarget } from "@/lib/workflow/workflow-targets";
import path from "node:path";
import type { Page } from "playwright";

const INSTAGRAM_ORIGIN = "https://www.instagram.com";

export type UnfollowRunResult = {
  attempted: number;
  succeeded: number;
  failed: number;
  skipped: number;
  unfollowedUsernames: string[];
  errors: string[];
};

export type RunWorkflowUnfollowsOptions = {
  accountId: string;
  username: string;
  targets: WorkflowTarget[];
  delayMs: number;
  proxy?: LaunchHumanBrowserOptions["proxy"];
  headless?: boolean;
};

async function ensureLoggedInProfile(
  page: Page,
  username: string,
  steps: ReturnType<typeof createLoginStepHandlerWithPage>,
): Promise<void> {
  const profileUrl = `${INSTAGRAM_ORIGIN}/${encodeURIComponent(username)}/`;
  steps.log("unfollow", `Perfil → ${profileUrl}`);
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
    throw new Error(
      "Sesión de Instagram expirada. Vuelve a iniciar sesión desde la página principal.",
    );
  }
}

export async function runWorkflowUnfollows(
  options: RunWorkflowUnfollowsOptions,
): Promise<UnfollowRunResult> {
  const profileDir = path.join(
    process.cwd(),
    ".automation-profiles",
    options.accountId,
  );
  const debugDir = path.join(process.cwd(), ".automation-profiles", "debug");
  const headless = options.headless ?? resolveHeadless();
  const delayMs = Math.max(1000, options.delayMs);

  const result: UnfollowRunResult = {
    attempted: 0,
    succeeded: 0,
    failed: 0,
    skipped: 0,
    unfollowedUsernames: [],
    errors: [],
  };

  if (options.targets.length === 0) {
    return result;
  }

  console.log(
    `  unfollow → @${options.username} (${options.targets.length} objetivo(s), headless=${headless})`,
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

    await ensureLoggedInProfile(page, options.username, steps);

    const followBtnCandidates = [
      page.getByRole("button", { name: /^seguir$/i }),
      page.getByRole("button", { name: /^follow$/i }),
      page.getByRole("button", { name: /^seguir también$/i }),
      page.getByRole("button", { name: /^follow back$/i }),
      page.locator("button").filter({ hasText: /^seguir$/i }),
      page.locator("button").filter({ hasText: /^follow$/i }),
      page.locator("button").filter({ hasText: /^seguir también$/i }),
      page.locator("button").filter({ hasText: /^follow back$/i }),
    ];

    const followingBtnCandidates = [
      page.getByRole("button", { name: /^siguiendo$/i }),
      page.getByRole("button", { name: /^following$/i }),
      page.locator("button").filter({ hasText: /^siguiendo$/i }),
      page.locator("button").filter({ hasText: /^following$/i }),
      page.locator("button").filter({ hasText: /siguiendo|following/i }),
    ];

    const confirmUnfollowCandidates = [
      page.getByRole("button", { name: /^dejar de seguir$/i }),
      page.getByRole("button", { name: /^unfollow$/i }),
      page.locator("button").filter({ hasText: /^dejar de seguir$/i }),
      page.locator("button").filter({ hasText: /^unfollow$/i }),
      page.locator('div[role="dialog"] button').filter({ hasText: /dejar de seguir|unfollow/i }),
    ];

    for (const target of options.targets) {
      result.attempted++;

      const targetProfileUrl = `${INSTAGRAM_ORIGIN}/${encodeURIComponent(target.username)}/`;
      steps.log("unfollow", `Navegando al perfil de @${target.username}`);
      await page.goto(targetProfileUrl, {
        waitUntil: "domcontentloaded",
        timeout: 60_000,
      });
      await humanPause(1500, 2500);

      let surface = await detectInstagramSurface(page);
      if (surface === "tablet_promo") {
        await recoverInstagramSurface(page, steps);
        surface = await detectInstagramSurface(page);
      }
      if (surface === "login") {
        await steps.screenshot("unfollow-session-expired");
        throw new Error("Sesión de Instagram expirada durante el unfollow.");
      }

      let isAlreadyUnfollowed = false;
      for (const loc of followBtnCandidates) {
        if (await loc.first().isVisible().catch(() => false)) {
          isAlreadyUnfollowed = true;
          break;
        }
      }

      if (isAlreadyUnfollowed) {
        steps.log("unfollow", `Ya no sigues a @${target.username} (omitido)`);
        result.skipped++;
        continue;
      }

      let followingBtn = null;
      for (const loc of followingBtnCandidates) {
        if (await loc.first().isVisible().catch(() => false)) {
          followingBtn = loc.first();
          break;
        }
      }

      if (!followingBtn) {
        result.failed++;
        const errStr = "No se encontró el botón de 'Siguiendo/Following' en su perfil";
        result.errors.push(`@${target.username}: ${errStr}`);
        steps.log("unfollow", `Fallo @${target.username}: ${errStr}`);
        await steps.screenshot(`unfollow-no-btn-${target.username}`);
        continue;
      }

      steps.log("unfollow", `Clic en botón Siguiendo de @${target.username}`);
      await followingBtn.scrollIntoViewIfNeeded().catch(() => {});
      await humanPause(400, 750);
      await followingBtn.click({ timeout: 10_000 });
      await humanPause(1200, 2000);

      let confirmBtn = null;
      for (const loc of confirmUnfollowCandidates) {
        if (await loc.first().isVisible().catch(() => false)) {
          confirmBtn = loc.first();
          break;
        }
      }

      if (confirmBtn) {
        steps.log("unfollow", `Confirmando Dejar de seguir para @${target.username}`);
        await confirmBtn.click({ timeout: 5000 });
        await humanPause(2000, 3500);

        let verifySuccess = false;
        for (const loc of followBtnCandidates) {
          if (await loc.first().isVisible().catch(() => false)) {
            verifySuccess = true;
            break;
          }
        }

        if (verifySuccess) {
          result.succeeded++;
          result.unfollowedUsernames.push(target.username);
          steps.log("unfollow", `OK @${target.username}`);
        } else {
          result.failed++;
          const errStr = "El botón no cambió a 'Seguir' tras confirmar";
          result.errors.push(`@${target.username}: ${errStr}`);
          steps.log("unfollow", `Fallo @${target.username}: ${errStr}`);
          await steps.screenshot(`unfollow-fail-status-${target.username}`);
        }
      } else {
        result.failed++;
        const errStr = "No se encontró el botón de confirmación de Dejar de seguir";
        result.errors.push(`@${target.username}: ${errStr}`);
        steps.log("unfollow", `Fallo @${target.username}: ${errStr}`);
        await steps.screenshot(`unfollow-no-modal-${target.username}`);
        await page.keyboard.press("Escape").catch(() => {});
      }

      await humanPause(delayMs, delayMs + 1000);
    }

    await steps.screenshot("unfollow-run-ok");
    return result;
  } finally {
    await humanPause(300, 600);
    await context.close();
  }
}

