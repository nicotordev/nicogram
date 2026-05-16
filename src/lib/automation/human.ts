import type { Locator, Page } from "playwright";

export function randomBetween(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function humanPause(minMs = 400, maxMs = 1200): Promise<void> {
  const ms = randomBetween(minMs, maxMs);
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function humanTypeLocator(
  locator: Locator,
  text: string,
): Promise<void> {
  await locator.click();
  await humanPause(150, 450);
  for (const char of text) {
    await locator.press(char, { delay: randomBetween(45, 190) });
    if (Math.random() < 0.07) {
      await humanPause(100, 350);
    }
  }
}

/** @deprecated Usa humanTypeLocator cuando el selector CSS no sea estable. */
export async function humanType(
  page: Page,
  selector: string,
  text: string,
): Promise<void> {
  await humanTypeLocator(page.locator(selector).first(), text);
}

export async function humanClickLocator(locator: Locator): Promise<void> {
  const box = await locator.boundingBox();
  if (!box) {
    throw new Error("humanClickLocator: elemento sin bounding box");
  }
  const page = locator.page();
  const x = box.x + box.width * (0.25 + Math.random() * 0.5);
  const y = box.y + box.height * (0.25 + Math.random() * 0.5);
  await page.mouse.move(x, y, { steps: randomBetween(10, 30) });
  await humanPause(60, 220);
  await page.mouse.click(x, y, { delay: randomBetween(35, 130) });
}

export async function humanClick(page: Page, selector: string): Promise<void> {
  await humanClickLocator(page.locator(selector).first());
}
