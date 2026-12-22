import { expect, test } from "@playwright/test";

test("E2E-001 cold visitor completes audit flow", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    /waste in your AI bill/i
  );

  // Add Cursor from tool palette
  await page.getByRole("button", { name: /Cursor/i }).first().click();

  await page.getByLabel("Plan").first().click();
  await page.getByRole("option", { name: /Business/ }).click();

  await page.getByLabel("Monthly spend ($)").first().fill("40");
  await page.getByLabel("Seats").first().fill("1");

  await page.getByLabel("Team size").fill("1");

  await page.locator("#audit-form").scrollIntoViewIfNeeded();

  const auditPost = page.waitForResponse(
    (res) =>
      res.url().includes("/api/audit") && res.request().method() === "POST"
  );
  await page.getByRole("button", { name: /Run my audit/i }).click();
  const auditRes = await auditPost;
  expect(auditRes.ok(), `audit API failed: ${auditRes.status()}`).toBeTruthy();

  await page.waitForURL(/\/audit\//, { timeout: 15_000 });
  await expect(page).toHaveURL(/\/audit\//);

  await expect(page.getByRole("heading", { level: 1 })).toContainText(/\$20 a month/);
  await expect(page.getByLabel("Downgrade to Cursor Pro")).toBeVisible();
});

test("E2E-002 sample token bill leads to a plan you can adjust", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try sample data" }).click();
  await expect(page.getByLabel("What claude-opus-4-8 is used for")).toHaveValue(/tags support tickets/);
  await page.getByRole("button", { name: /Run my audit/i }).click();
  await page.waitForURL(/\/audit\//, { timeout: 30_000 });

  await expect(page.getByRole("heading", { name: "Your plan" })).toBeVisible();
  const total = page.getByText(/With what you ticked/);
  const before = await total.textContent();
  await page.getByRole("checkbox").first().click();
  await expect(total).not.toHaveText(before ?? "");
  await page.getByText("Prompt for your coding agent").first().click();
  await expect(page.getByRole("button", { name: "Copy prompt" }).first()).toBeVisible();
});

test("E2E-003 pasted list fills in the stack", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Usage export, invoice or list of tools").fill("Cursor Business, 8 seats, $320\nClaude Team, 5 seats, $125");
  await page.getByRole("button", { name: "Read it" }).click();
  await expect(page.getByText(/Found 2 subscriptions/)).toBeVisible();
  await expect(page.getByLabel("Monthly spend ($)").first()).toHaveValue("320");
});
