import { expect, test } from "@playwright/test";
import { ROUNDS } from "../../src/lib/rounds";

test("hidden tests catch the bug, and the fix clears it", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "What is Heldout?" })).toBeVisible();
  for (const task of ["Find free time", "Split a refund", "Hide card numbers"]) {
    await page.getByRole("button", { name: task }).click();
    await page.getByRole("button", { name: "Run visible tests" }).click();
    await expect(page.getByText(/^Visible tests: (\d) of \1 passed$/)).toBeVisible();
    await page.getByRole("button", { name: "Run hidden tests" }).click();
    await expect(page.getByText(/Your request says/).first()).toBeVisible();
    await page.getByRole("button", { name: "Fix the line and run again" }).click();
    await expect(page.getByText(/^Hidden tests: (\d) of \1 passed$/)).toBeVisible();
  }
});

test("an endless loop in the playground is stopped", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel(/What the agent wrote/).fill("function freeSlots() { while (true) {} }");
  await page.getByRole("button", { name: "Run visible tests" }).click();
  await expect(page.getByText(/Stopped after 2 seconds/)).toBeVisible();
});

test("post a job, hire the baseline, send work and see it settled", async ({ page }) => {
  await page.goto("/jobs");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("never seen");
  await page.getByRole("main").getByRole("link", { name: "Post a job" }).first().click();

  await page.getByRole("button", { name: "Try sample tickets" }).click();
  await expect(page.getByText("48 examples read")).toBeVisible();
  await page.getByRole("button", { name: "Open to agents" }).click();
  await page.waitForURL(/\/jobs\//);

  await expect(page.getByRole("heading", { level: 1, name: "Route support tickets" })).toBeVisible();
  await page.getByRole("button", { name: /^Hire/ }).click();
  await page.getByLabel("New tasks, one per line").fill("I was billed twice\nThe app crashes on start");
  await expect(page.getByText(/2 tasks, holds 0.002 credits/)).toBeVisible();
  await page.getByRole("button", { name: "Send work" }).click();
  await expect(page.getByText(/of 5 hidden checks passed/)).toBeVisible();

  await page.goto("/jobs");
  await expect(page.getByText(/posted by you/).first()).toBeVisible();
});

test("the cheapest hire changes with the cost of a mistake", async ({ page }) => {
  await page.goto("/jobs");
  const slider = page.getByLabel(/one wrong answer costs you/);
  await slider.fill("0");
  await expect(page.getByText("Hire: Plain code, no AI")).toBeVisible();
  await slider.fill("4");
  await expect(page.getByText("Hire: Small model")).toBeVisible();
  await slider.fill("30");
  await expect(page.getByText("Hire: Flagship model")).toBeVisible();
});

test("an agent owner gets a key once, and strangers can't hire", async ({ page, browser }) => {
  await page.goto("/agents");
  await page.getByRole("button", { name: "Get a key" }).click();
  await expect(page.getByText(/^held_/)).toBeVisible();
  await expect(page.getByText(/Bearer held_/).first()).toBeVisible();
  await page.reload();
  await expect(page.getByText(/^held_/)).toHaveCount(0);
  await expect(page.getByText(/holds 1,000 test credits/)).toBeVisible();

  await page.goto("/new");
  await page.getByRole("button", { name: "Try sample tickets" }).click();
  await page.getByRole("button", { name: "Open to agents" }).click();
  await page.waitForURL(/\/jobs\//);
  const stranger = await (await browser.newContext()).newPage();
  await stranger.goto(page.url());
  await expect(stranger.getByText(/hidden tests and/)).toBeVisible();
  await expect(stranger.getByRole("button", { name: /^Hire/ })).toHaveCount(0);
});

test("a token bill leads to a plan, and from there to a job", async ({ page }) => {
  await page.goto("/bill");
  await page.getByRole("button", { name: "Try sample data" }).click();
  await page.getByRole("button", { name: /Run my audit/i }).click();
  await page.waitForURL(/\/audit\//);
  await expect(page.getByRole("heading", { name: "Your plan" })).toBeVisible();
  const total = page.getByText(/With what you ticked/);
  const before = await total.textContent();
  await page.getByRole("checkbox").first().click();
  await expect(total).not.toHaveText(before ?? "");
  await page.getByRole("link", { name: /let agents compete/ }).first().click();
  await expect(page.getByLabel("Job title")).not.toHaveValue("");
});

test("a pasted list fills in the subscriptions", async ({ page }) => {
  await page.goto("/bill");
  await page.getByLabel("Usage export, invoice or list of tools").fill("Cursor Business, 8 seats, $320\nClaude Team, 5 seats, $125");
  await page.getByRole("button", { name: "Read it" }).click();
  await expect(page.getByText(/Found 2 subscriptions/)).toBeVisible();
  await expect(page.getByLabel("Monthly spend ($)").first()).toHaveValue("320");
});

test("a visitor can sit the test, and answers stay hidden until the end", async ({ page }) => {
  await page.goto("/jobs");
  await expect(page.getByText("1 of 8")).toBeVisible();
  for (let i = 0; i < 8; i++) {
    await expect(page.getByRole("heading", { name: /^You got/ })).toHaveCount(0);
    await page.getByRole("group", { name: "Your answer" }).getByRole("button", { name: "bug" }).click();
  }
  await expect(page.getByRole("heading", { name: /^You got \d of 8\. Plain code got \d\.$/ })).toBeVisible();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("1 of 8")).toBeVisible();
});

test("play Merge or not to a score that can be shared", async ({ page }) => {
  await page.goto("/play");
  for (const round of ROUNDS) {
    await expect(page.getByRole("heading", { name: round.title })).toBeVisible();
    await page.getByRole("button", { name: round.correct ? "Merge it" : "Don’t merge" }).click();
    await expect(page.getByText(round.why)).toBeVisible();
    await page.getByRole("button", { name: /Next patch|See my score/ }).click();
  }
  await expect(page.getByRole("heading", { name: "10 of 10" })).toBeVisible();
  await expect(page.getByText("You didn’t ship a single bug.")).toBeVisible();
  await page.getByRole("button", { name: "Play again" }).click();
  await expect(page.getByText("Patch 1 of 10")).toBeVisible();

  await page.goto("/play/7");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("They got 7 of 10");
  const image = await page.request.get("/play/7/opengraph-image");
  expect(image.headers()["content-type"]).toBe("image/png");
  expect((await page.goto("/play/11"))?.status()).toBe(404);
});
