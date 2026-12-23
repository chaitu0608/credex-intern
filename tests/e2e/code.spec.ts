import { expect, test } from "@playwright/test";

test("the code page shows the bug only after you decide", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Check code", exact: true }).click();
  await expect(page.getByText(/4 of 4 tests pass/)).toBeVisible();
  await expect(page.getByText(/11 of 12 passed/)).toBeHidden();
  await page.getByRole("button", { name: "Merge it" }).click();
  await expect(page.getByText(/11 of 12 passed/)).toBeVisible();
  await expect(page.getByText("/plugin install heldout@heldout")).toBeVisible();
});
