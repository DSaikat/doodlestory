import { expect, test, type Locator, type Page } from "@playwright/test";
import { messages } from "../src/content/messages";

const canvasOf = (page: Page) => page.getByRole("img", { name: messages.canvas.label });
const doneOf = (page: Page) => page.getByRole("button", { name: messages.controls.done });

async function startRoundOne(page: Page) {
  await page.goto("/");
  await page.getByLabel(messages.name.label).fill("Mia");
  await page.getByRole("button", { name: messages.name.proceed }).click();
  await page.getByLabel(messages.topic.placeholder).fill("a brave little turtle");
  await page.getByRole("button", { name: messages.topic.submit }).click();
  await expect(doneOf(page)).toBeDisabled();
}

/** Red channel of the canvas pixel at its centre: dark where ink is. */
async function centreRed(canvas: Locator): Promise<number> {
  return canvas.evaluate((el) => {
    const c = el as HTMLCanvasElement;
    const ctx = c.getContext("2d");
    if (!ctx) throw new Error("no 2d context");
    return ctx.getImageData(Math.round(c.width / 2), Math.round(c.height / 2), 1, 1).data[0];
  });
}

test.describe("mouse drawing", () => {
  test("a drag draws a visible line and enables Done", async ({ page }) => {
    await startRoundOne(page);
    const canvas = canvasOf(page);
    const box = await canvas.boundingBox();
    if (!box) throw new Error("canvas not visible");
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width * 0.2, y);
    await page.mouse.down();
    for (let i = 1; i <= 20; i++) {
      await page.mouse.move(box.x + box.width * (0.2 + (0.6 * i) / 20), y);
    }
    await page.mouse.up();

    await expect(doneOf(page)).toBeEnabled();
    expect(await centreRed(canvas)).toBeLessThan(120);
  });

  test("the 11th stroke in a round is refused and the limit message shows", async ({ page }) => {
    await startRoundOne(page);
    const canvas = canvasOf(page);
    const box = await canvas.boundingBox();
    if (!box) throw new Error("canvas not visible");
    for (let i = 0; i < 11; i++) {
      await page.mouse.click(box.x + box.width * (0.1 + 0.07 * i), box.y + box.height / 2);
    }
    await expect(page.getByText(messages.draw.limit)).toBeVisible();
    await expect(doneOf(page)).toBeEnabled();
  });
});

test.describe("touch drawing", () => {
  test.use({ hasTouch: true });

  test("a tap counts as a stroke and enables Done", async ({ page }) => {
    await startRoundOne(page);
    const box = await canvasOf(page).boundingBox();
    if (!box) throw new Error("canvas not visible");
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await expect(doneOf(page)).toBeEnabled();
  });

  test("a finger drag draws a line (Chromium touch emulation)", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "touch drag uses the Chromium DevTools protocol");
    await startRoundOne(page);
    const canvas = canvasOf(page);
    const box = await canvas.boundingBox();
    if (!box) throw new Error("canvas not visible");
    const y = box.y + box.height / 2;
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: box.x + box.width * 0.2, y }],
    });
    for (let i = 1; i <= 20; i++) {
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: box.x + box.width * (0.2 + (0.6 * i) / 20), y }],
      });
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });

    await expect(doneOf(page)).toBeEnabled();
    expect(await centreRed(canvas)).toBeLessThan(120);
  });
});
