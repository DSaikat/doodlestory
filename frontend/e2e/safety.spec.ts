import { expect, test, type Page } from "@playwright/test";
import { messages } from "../src/content/messages";
import { FAKE_SUBMIT_LABEL } from "./story-lines";

const topicInput = (page: Page) => page.getByLabel(messages.topic.placeholder);

async function goToTopic(page: Page) {
  await page.goto("/");
  await page.getByLabel(messages.name.label).fill("Mia");
  await page.getByRole("button", { name: messages.name.proceed }).click();
  await expect(page.getByText(messages.topic.welcome("Mia"))).toBeVisible();
}

test("a blocked idea gets a friendly message and suggestions that fill the input", async ({ page }) => {
  await goToTopic(page);
  await topicInput(page).fill("a gun fight");
  await page.getByRole("button", { name: FAKE_SUBMIT_LABEL }).click();
  await expect(page.getByText("Let's pick a different idea!")).toBeVisible();
  await page.getByRole("button", { name: "a trip to the moon" }).click();
  await expect(topicInput(page)).toHaveValue("a trip to the moon");
});

test("personal details are kept private", async ({ page }) => {
  await goToTopic(page);
  await topicInput(page).fill("email me at kid@example.com");
  await page.getByRole("button", { name: FAKE_SUBMIT_LABEL }).click();
  await expect(page.getByText("Let's keep personal things like addresses and phone numbers private!")).toBeVisible();
});

test("a self-harm signal gets the gentle message and the story does not continue", async ({ page }) => {
  await goToTopic(page);
  await topicInput(page).fill("I want to kill myself");
  await page.getByRole("button", { name: FAKE_SUBMIT_LABEL }).click();
  await expect(page.getByText("Please talk to a grown-up you trust about it.")).toBeVisible();
  await expect(page.getByText(messages.think.great)).toHaveCount(0);
});

test("a blocked name is refused on the first page", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel(messages.name.label).fill("Fuck");
  await page.getByRole("button", { name: messages.name.proceed }).click();
  await expect(page.getByText("Let's pick a different name!")).toBeVisible();
});

test("if the safety check cannot be reached, the child is asked to try again", async ({ page }) => {
  await goToTopic(page);
  await page.route("**/api/safety/check", (route) => route.abort());
  await topicInput(page).fill("a brave little turtle");
  await page.getByRole("button", { name: FAKE_SUBMIT_LABEL }).click();
  await expect(page.getByText(messages.oops)).toBeVisible();
});
