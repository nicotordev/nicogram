import { mkdir } from "node:fs/promises";
import path from "node:path";
import type { Page } from "playwright";

export type LoginStepHandler = {
  log: (step: string, detail?: string) => void;
  screenshot: (step: string) => Promise<void>;
};

export function createLoginStepHandler(
  prefix: string,
  debugDir?: string,
): LoginStepHandler {
  return {
    log(step, detail) {
      const msg = detail ? `${step} — ${detail}` : step;
      console.log(`  [${prefix}/${step}] ${msg}`);
    },
    async screenshot() {
      if (!debugDir) return;
      await mkdir(debugDir, { recursive: true });
    },
  };
}

export function createLoginStepHandlerWithPage(
  page: Page,
  prefix: string,
  debugDir?: string,
): LoginStepHandler {
  const base = createLoginStepHandler(prefix, debugDir);
  return {
    log(step, detail) {
      base.log(step, detail);
    },
    async screenshot(step) {
      if (!debugDir) return;
      await mkdir(debugDir, { recursive: true });
      const file = path.join(debugDir, `${prefix}-${step}-${Date.now()}.png`);
      await page.screenshot({ path: file, fullPage: true }).catch(() => {});
      base.log(step, `captura → ${file}`);
    },
  };
}
