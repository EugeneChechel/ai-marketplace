import { expect, test, type Page } from "@playwright/test";

const cards = (page: Page) => page.getByRole("main").getByRole("listitem");
const heading = (page: Page, name: string) =>
  page.getByRole("heading", { name, exact: true, level: 3 });

test("searches while typing and marks the matches", async ({ page }) => {
  await page.goto("./");
  const all = await cards(page).count();
  await page
    .getByRole("searchbox", { name: "What do you need?" })
    .fill("evidence");

  await expect(heading(page, "researcher")).toBeVisible();
  expect(await cards(page).count()).toBeLessThan(all);
  await expect(page.getByText(/^\d+ results?$/)).toBeVisible();
  await expect(cards(page).first().locator("mark").first()).toHaveText(
    /evidence/i,
  );
});

test("filters by type and category", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("checkbox", { name: "Agents" }).check();
  await expect(heading(page, "spec-creator")).toBeVisible();
  await expect(heading(page, "researcher")).toBeVisible();
  await expect(
    page.locator(".card-type").filter({ hasNotText: "Agent" }),
  ).toHaveCount(0);

  await page.getByRole("checkbox", { name: "research", exact: true }).check();
  await expect(cards(page)).toHaveCount(1);
  await expect(page.getByText("1 result", { exact: true })).toBeVisible();
});

test("restores a shared link, Back, and Forward", async ({ page }) => {
  await page.goto("./#/?q=plan&type=agent");
  const search = page.getByRole("searchbox");
  const agents = page.getByRole("checkbox", { name: "Agents" });
  await expect(search).toHaveValue("plan");
  await expect(agents).toBeChecked();

  await agents.uncheck();
  await expect(page).toHaveURL(/#\/\?q=plan$/);
  await page.goBack();
  await expect(agents).toBeChecked();
  await page.goForward();
  await expect(agents).not.toBeChecked();
});

test("explains an empty result and clears it", async ({ page }) => {
  await page.goto("./#/?q=xyzzy&type=skill");
  await expect(page.getByText(/^Nothing matches/)).toBeVisible();
  await page.getByRole("button", { name: "Clear search and filters" }).click();

  await expect(page.getByRole("searchbox")).toBeFocused();
  await expect(page.getByRole("searchbox")).toHaveValue("");
  await expect(cards(page).first()).toBeVisible();
  await expect(page).toHaveURL(/#\/$/);
});

test("shows a query as text, never as HTML", async ({ page }) => {
  await page.goto(
    `./#/?q=${encodeURIComponent("<img src=x onerror=alert(1)>")}`,
  );
  await expect(page.getByRole("searchbox")).toHaveValue(/<img/);
  await expect(page.locator("img")).toHaveCount(0);
});

test("links a card to its source", async ({ page }) => {
  await page.goto("./#/?type=agent");
  await expect(
    page.getByRole("link", { name: "spec-creator" }),
  ).toHaveAttribute(
    "href",
    /\/blob\/main\/plugins\/sdd-engineering\/agents\/spec-creator\.md$/,
  );
});

test("shows the rest of a long description", async ({ page }) => {
  await page.goto("./#/?type=agent");
  const card = cards(page).filter({ has: heading(page, "spec-creator") });
  const end = card.getByText(/never approves a spec/);
  await expect(end).toHaveCount(0);

  const button = card.getByRole("button", { name: "Show more: spec-creator" });
  await button.click();
  await expect(end).toBeVisible();
  await expect(
    card.getByRole("button", { name: "Show less: spec-creator" }),
  ).toHaveAttribute("aria-expanded", "true");
});

test("works with the keyboard", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("searchbox").focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  await expect(page.getByRole("checkbox", { name: "Plugins" })).toBeChecked();
});
