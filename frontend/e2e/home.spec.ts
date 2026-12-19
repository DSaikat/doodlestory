import { expect, test } from "@playwright/test";

test("placeholder page loads from the backend", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Doodle Tales" })).toBeVisible();
});
