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
