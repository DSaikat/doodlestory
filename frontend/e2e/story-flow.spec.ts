import { expect, test, type Page } from "@playwright/test";
import { messages } from "../src/content/messages";
import { FAKE_STORY_LINES, FAKE_STORY_TITLE, FAKE_SUBMIT_LABEL } from "./story-lines";

const canvasOf = (page: Page) => page.getByRole("img", { name: messages.canvas.label });

/** Coloured pixels on the whole canvas (not paper or ink). */
async function colouredPixels(page: Page): Promise<number> {
  return canvasOf(page).evaluate((el) => {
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

test("walks Page 1 to The End, then starts a new story", async ({ page }) => {
  test.setTimeout(120_000);

  await page.goto("/");
  await page.getByLabel(messages.name.label).fill("Mia");
  await page.getByRole("button", { name: messages.name.proceed }).click();

  await expect(page.getByText(messages.topic.welcome("Mia"))).toBeVisible();
  await page.getByLabel(messages.topic.placeholder).fill("a brave little turtle");
  await page.getByRole("button", { name: FAKE_SUBMIT_LABEL }).click();

  // Thinking, then the picture draws itself, with no further input from the child.
  await expect(page.locator(".thinking")).toBeVisible();
  await expect(page.getByRole("button", { name: messages.controls.startNew })).toHaveCount(0);
  await expect(page.getByText(messages.end)).toBeVisible({ timeout: 20_000 });

  await expect(page.getByText(FAKE_STORY_TITLE)).toBeVisible();
  for (const line of FAKE_STORY_LINES) {
    await expect(page.getByText(line)).toBeVisible();
  }
  expect(await colouredPixels(page)).toBeGreaterThan(500);

  await page.getByRole("button", { name: messages.controls.startNew }).click();
  await expect(page.getByText(messages.topic.welcome("Mia"))).toBeVisible();
  await expect(page.getByLabel(messages.topic.placeholder)).toBeVisible();
  await expect(page.getByText(messages.end)).toHaveCount(0);
});
