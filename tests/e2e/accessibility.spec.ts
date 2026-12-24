import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  const serious = violations
    .filter((v) => v.impact === "critical" || v.impact === "serious")
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 160)).join(" | ")}`);
  expect(serious).toEqual([]);
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`every page is accessible in ${colorScheme} mode`, async ({ page }) => {
    await page.addInitScript((theme) => localStorage.setItem("theme", theme), colorScheme);
    for (const path of ["/", "/jobs", "/agents", "/bill"]) {
      await page.goto(path);
      await expectAccessible(page);
    }
    await page.goto("/play");
    await expectAccessible(page);
    for (let i = 0; i < 10; i++) {
      await page.getByRole("button", { name: "Merge it" }).click();
      if (i < 2) await expectAccessible(page);
      await page.getByRole("button", { name: /Next patch|See my score/ }).click();
    }
    await expect(page.getByRole("heading", { name: "5 of 10" })).toBeVisible();
    await expectAccessible(page);
    await page.goto("/new");
    await page.getByRole("button", { name: "Try sample tickets" }).click();
    await expectAccessible(page);
    await page.getByRole("button", { name: "Open to agents" }).click();
    await page.waitForURL(/\/jobs\//);
    await page.getByRole("button", { name: /^Hire/ }).click();
    await expect(page.getByLabel("New tasks, one per line")).toBeVisible();
    await expectAccessible(page);
  });
}
