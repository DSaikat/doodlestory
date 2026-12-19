import { expect, test, type Locator, type Page } from "@playwright/test";
import { messages } from "../src/content/messages";
import { FAKE_STORY_LINES } from "./story-lines";

const CANVAS_POINT = { x: 300, y: 150 };

/** Coloured pixels in the left, middle and right thirds of the canvas. */
async function colouredByThird(canvas: Locator): Promise<number[]> {
  return canvas.evaluate((el) => {
    const c = el as HTMLCanvasElement;
    const data = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
    const counts = [0, 0, 0];
    for (let y = 0; y < c.height; y++) {
      for (let x = 0; x < c.width; x++) {
        const i = (y * c.width + x) * 4;
        const max = Math.max(data[i], data[i + 1], data[i + 2]);
        const min = Math.min(data[i], data[i + 1], data[i + 2]);
        if (max - min > 60) counts[Math.min(2, Math.floor((3 * x) / c.width))]++;
      }
    }
    return counts;
  });
}

/** Pixels that are clearly coloured (not paper or ink), counted on the whole canvas. */
async function colouredPixels(canvas: Locator): Promise<number> {
  return canvas.evaluate((el) => {
    const c = el as HTMLCanvasElement;
    const data = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
    let count = 0;
    for (let i = 0; i < data.length; i += 4) {
      const max = Math.max(data[i], data[i + 1], data[i + 2]);
      const min = Math.min(data[i], data[i + 1], data[i + 2]);
      if (max - min > 60) count++;
    }
    return count;
  });
}

/** Tap the canvas once, then press Done once the button is enabled. */
async function drawAndFinish(page: Page) {
  await page.getByRole("img", { name: messages.canvas.label }).click({ position: CANVAS_POINT });
  await page.getByRole("button", { name: messages.controls.done }).click();
}

test("walks Page 1 to Page 8 and back to Page 2", async ({ page }) => {
  test.setTimeout(120_000);
  const canvasOf = () => page.getByRole("img", { name: messages.canvas.label });
  const done = page.getByRole("button", { name: messages.controls.done });

  await page.goto("/");
  await page.getByLabel(messages.name.label).fill("Mia");
  await page.getByRole("button", { name: messages.name.proceed }).click();

  await expect(page.getByText(messages.topic.welcome("Mia"))).toBeVisible();
  await page.getByLabel(messages.topic.placeholder).fill("a brave little turtle");
  await page.getByRole("button", { name: messages.topic.submit }).click();

  await expect(page.getByText(messages.draw.firstDone)).toBeVisible();
  await expect(done).toBeDisabled();

  // Round 1: draw, think, animate, then draw again.
  await drawAndFinish(page);
  await expect(page.getByText(messages.think.great)).toBeVisible();
  await expect(done).toBeDisabled();
  await expect(page.getByText(messages.draw.moreDone)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(FAKE_STORY_LINES[0]).first()).toBeVisible();
  await expect(done).toBeDisabled();

  // Round 2.
  await drawAndFinish(page);
  await expect(page.getByText(messages.draw.continueDone)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(FAKE_STORY_LINES[0]).first()).toBeVisible();

  // Round 3: ending, then The End.
  await drawAndFinish(page);
  await expect(page.getByText(messages.think.beauty)).toBeVisible();
  await expect(page.getByText(messages.think.beauty)).toBeHidden({ timeout: 5000 });
  // Let the animation clock start before seeking, or its start would override the seek.
  await page.waitForTimeout(200);
  const seek = (ms: number) =>
    page.evaluate((t) => (window as unknown as { __dt: { seek: (ms: number) => void } }).__dt.seek(t), ms);
  await seek(3500);
  const midway = await colouredByThird(canvasOf());
  expect(midway[0]).toBeGreaterThan(0);
  expect(midway[2]).toBe(0);
  await seek(5000);
  const full = await colouredByThird(canvasOf());
  expect(full.every((count) => count > 0)).toBe(true);
  const theEnd = page.getByText(messages.end);
  await expect(theEnd).toBeVisible({ timeout: 15_000 });
  const size = await theEnd.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(size).toBeGreaterThanOrEqual(56);
  await expect(page.getByText(FAKE_STORY_LINES[1]).first()).toBeVisible();
  await expect(done).toHaveCount(0);
  expect(await colouredPixels(canvasOf())).toBeGreaterThan(1000);
  const topAndBottom = await canvasOf().evaluate((el) => {
    const c = el as HTMLCanvasElement;
    const ctx = c.getContext("2d")!;
    const top = ctx.getImageData(4, 4, 1, 1).data;
    const bottom = ctx.getImageData(4, c.height - 5, 1, 1).data;
    return [Array.from(top.slice(0, 3)), Array.from(bottom.slice(0, 3))];
  });
  expect(topAndBottom[0]).not.toEqual(topAndBottom[1]);

  await page.getByRole("button", { name: messages.controls.startNew }).click();
  await expect(page.getByText(messages.topic.welcome("Mia"))).toBeVisible();
  await expect(page.getByLabel(messages.topic.placeholder)).toBeVisible();
});
