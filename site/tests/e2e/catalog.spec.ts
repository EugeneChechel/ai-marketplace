import { expect, test } from "@playwright/test";

const CATALOG = "**/data/catalog.json?v=*";
const INSTALL = "/plugin install hello-world@gene-ai-tools";

test("shows a card for every artifact, plugins first", async ({
  page,
  request,
}) => {
  const { artifacts } = await (await request.get("data/catalog.json")).json();
  await page.goto("./");

  const cards = page.getByRole("main").getByRole("listitem");
  await expect(cards).toHaveCount(artifacts.length);
  await expect(cards.first()).toContainText("Plugin");

  const skill = cards.filter({
    has: page.getByRole("heading", { name: "hello", exact: true }),
  });
  await expect(skill).toContainText("in hello-world");
  await expect(skill).toContainText(INSTALL);
});

test("requests the catalog of its own build, not a cached older one", async ({
  page,
}) => {
  const request = page.waitForRequest(/catalog\.json/);
  await page.goto("./");
  const version = new URL((await request).url()).searchParams.get("v");

  expect(version).toMatch(/^[0-9a-f]{40}$/);
  await expect(
    page.getByRole("link", { name: /Built from commit/ }),
  ).toHaveAttribute("href", new RegExp(`/commit/${version}$`));
});

test("copies the install and marketplace commands", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("./");
  const clipboard = () => page.evaluate(() => navigator.clipboard.readText());

  for (const command of [
    INSTALL,
    "/plugin marketplace add EugeneChechel/ai-marketplace",
  ]) {
    await page
      .getByRole("button", { name: `Copy command: ${command}` })
      .first()
      .click();
    await expect(
      page.getByText("Copied", { exact: true }).first(),
    ).toBeVisible();
    expect(await clipboard()).toBe(command);
  }
});

test("explains what to do when copying is blocked", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error("blocked"));
  });
  await page.goto("./");
  await page
    .getByRole("button", { name: /^Copy command/ })
    .first()
    .click();
  await expect(page.getByText(/Copying failed/)).toBeVisible();
});

test("shows a loading state, then an error that can be retried", async ({
  page,
}) => {
  let release = () => {};
  const blocked = new Promise<void>((resolve) => (release = resolve));
  await page.route(CATALOG, async (route) => {
    await blocked;
    await route.abort();
  });
  await page.goto("./");
  await expect(page.getByText("Loading the catalog…")).toBeVisible();

  release();
  await expect(page.getByRole("alert")).toHaveText(
    "The catalog could not be loaded.",
  );

  await page.unroute(CATALOG);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(
    page.getByRole("heading", { name: "Catalog", exact: true }),
  ).toBeVisible();
});

test("fits a 320 px wide screen", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("./");
  await expect(page.getByRole("listitem").first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});
