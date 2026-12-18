const { test, expect } = require("@playwright/test");

test("filter requests and restore the complete register", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("status")).toHaveText("3 requests · 6 days");
  await page.getByLabel("Status").selectOption("Pending");
  await expect(page.getByRole("status")).toHaveText("1 request · 1 day");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.getByRole("cell", { name: "Ravi" })).toBeVisible();
  await page.getByLabel("Status").selectOption("");
  await expect(page.locator("tbody tr")).toHaveCount(3);
});
