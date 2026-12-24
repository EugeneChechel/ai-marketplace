import { expect, test } from "@playwright/test";

test("serves the page and the catalog data under the Pages base path", async ({
  page,
  request,
}) => {
  await page.goto("./");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  const response = await request.get("data/catalog.json");
  expect(response.ok()).toBe(true);
  expect(await response.json()).toHaveProperty("artifacts");
});

test("links to the commit it was built from", async ({ page }) => {
  await page.goto("./");
  await expect(
    page.getByRole("link", { name: /^Built from commit/ }),
  ).toHaveAttribute(
    "href",
    /^https:\/\/github\.com\/EugeneChechel\/ai-marketplace\/commit\/[0-9a-f]{40}$/,
  );
});
