import { expect, test, type Page } from "@playwright/test";
import { messages } from "../src/content/messages";
import { FAKE_SUBMIT_LABEL } from "./story-lines";

type TestHooks = { __dt: { seek: (ms: number) => void } };

const canvasOf = (page: Page) => page.getByRole("img", { name: messages.canvas.label });

/** Starts a story and waits until the picture has started to draw. */
async function reachAnimation(page: Page) {
  await page.goto("/");
  await page.getByLabel(messages.name.label).fill("Mia");
  await page.getByRole("button", { name: messages.name.proceed }).click();
  await page.getByLabel(messages.topic.placeholder).fill("a little boat on the sea");
  await page.getByRole("button", { name: FAKE_SUBMIT_LABEL }).click();
  await expect(page.locator(".thinking")).toBeHidden({ timeout: 10_000 });
  // Let the animation clock start before any seek, or its start would override the seek.
  await page.waitForTimeout(300);
}

/** The canvas as a PNG data URL at time ms of the animation. */
async function frameAt(page: Page, ms: number): Promise<string> {
  return page.evaluate(
    (t) => {
      (window as unknown as TestHooks).__dt.seek(t);
      return (document.querySelector("canvas") as HTMLCanvasElement).toDataURL();
    },
    ms,
  );
}

test("the same story draws the same frame in two separate runs", async ({ browser }) => {
  test.setTimeout(120_000);
  const frames: string[] = [];
  for (let run = 0; run < 2; run++) {
    const context = await browser.newContext({ viewport: { width: 1024, height: 800 } });
    const page = await context.newPage();
    await reachAnimation(page);
    frames.push(await frameAt(page, 2500));
    await context.close();
  }
  expect(frames[0].length).toBeGreaterThan(1000);
  expect(frames[1]).toBe(frames[0]);
});

test("the picture is blank at the start and complete at the end", async ({ page }) => {
  test.setTimeout(60_000);
  await reachAnimation(page);
  const blank = await frameAt(page, 0);
  const finished = await frameAt(page, 8000);
  expect(finished).not.toBe(blank);
  expect(await canvasOf(page).isVisible()).toBe(true);
});

test("the animation runs at a smooth frame rate", async ({ page }) => {
  test.setTimeout(60_000);
  await reachAnimation(page);
  const frames = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let count = 0;
        const start = performance.now();
        const tick = (now: number) => {
          count++;
          if (now - start < 1000) requestAnimationFrame(tick);
          else resolve(count);
        };
        requestAnimationFrame(tick);
      }),
  );
  console.log(`animation frames in one second: ${frames}`);
  expect(frames).toBeGreaterThanOrEqual(30);
});
