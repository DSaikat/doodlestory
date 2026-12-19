import { expect, test, type Page } from "@playwright/test";
import { messages } from "../src/content/messages";

type TestHooks = { __dt: { seek: (ms: number) => void } };

const canvasOf = (page: Page) => page.getByRole("img", { name: messages.canvas.label });

/** Two strokes: a wavy line (becomes a mover) and a tap (becomes a sun). */
async function drawTwoStrokes(page: Page) {
  const box = await canvasOf(page).boundingBox();
  if (!box) throw new Error("canvas not visible");
  const y = box.y + box.height * 0.6;
  await page.mouse.move(box.x + box.width * 0.1, y);
  await page.mouse.down();
  for (let i = 1; i <= 30; i++) {
    const t = i / 30;
    await page.mouse.move(box.x + box.width * (0.1 + 0.8 * t), y - box.height * 0.15 * Math.sin(2 * Math.PI * t));
  }
  await page.mouse.up();
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.2);
}

/** Two taps: exact, repeatable input (drag paths can differ between runs in WebKit). */
async function drawTwoTaps(page: Page) {
  const box = await canvasOf(page).boundingBox();
  if (!box) throw new Error("canvas not visible");
  await page.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.6);
  await page.mouse.click(box.x + box.width * 0.7, box.y + box.height * 0.3);
}

/** Starts a story, draws round one, and waits until its animation has begun. */
async function reachAnimation(page: Page, draw: (page: Page) => Promise<void> = drawTwoStrokes) {
  await page.goto("/");
  await page.getByLabel(messages.name.label).fill("Mia");
  await page.getByRole("button", { name: messages.name.proceed }).click();
  await page.getByLabel(messages.topic.placeholder).fill("a little boat on the sea");
  await page.getByRole("button", { name: messages.topic.submit }).click();
  // The topic is checked before the round starts, and the canvas ignores input until then.
  await expect(page.getByText(messages.draw.firstDone)).toBeVisible();
  await draw(page);
  await page.getByRole("button", { name: messages.controls.done }).click();
  await expect(page.getByText(messages.think.great)).toBeHidden({ timeout: 5000 });
  // Let the animation clock start before any seek, or its start would override the seek.
  await page.waitForTimeout(300);
}

test("the same story draws the same frame in two separate runs", async ({ browser }) => {
  test.setTimeout(120_000);
  const frames: string[] = [];
  for (let run = 0; run < 2; run++) {
    const context = await browser.newContext({ viewport: { width: 1024, height: 800 } });
    const page = await context.newPage();
    await reachAnimation(page, drawTwoTaps);
    frames.push(
      await page.evaluate(
        (ms) => {
          (window as unknown as TestHooks).__dt.seek(ms);
          const canvas = document.querySelector("canvas") as HTMLCanvasElement;
          return canvas.toDataURL();
        },
        2500,
      ),
    );
    await context.close();
  }
  expect(frames[0].length).toBeGreaterThan(1000);
  expect(frames[1]).toBe(frames[0]);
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
