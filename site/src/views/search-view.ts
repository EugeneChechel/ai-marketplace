import type { Catalog } from "../catalog-types.ts";
import { addMarketplaceCommand } from "../commands.ts";
import { t } from "../i18n/i18n.ts";
import { commandView } from "./command-view.ts";
import { element } from "./element.ts";
import { resultsView } from "./results-view.ts";

export function loadingView(): Node[] {
  return [pageTitle(), element("p", { role: "status" }, t("catalog.loading"))];
}

export function errorView(retry: () => void): Node[] {
  const button = element("button", { type: "button" }, t("catalog.retry"));
  button.addEventListener("click", retry);
  return [
    pageTitle(),
    element("p", { role: "alert" }, t("catalog.error")),
    button,
  ];
}

export function searchView(catalog: Catalog): Node[] {
  return [
    pageTitle(),
    element(
      "p",
      { class: "intro" },
      t("page.intro", { marketplace: catalog.marketplace }),
    ),
    element(
      "section",
      { class: "setup", "aria-labelledby": "setup-title" },
      element("h2", { id: "setup-title" }, t("setup.title")),
      element("p", {}, t("setup.hint")),
      commandView(addMarketplaceCommand),
    ),
    resultsView(catalog),
  ];
}

function pageTitle(): HTMLElement {
  return element("h1", {}, t("page.title"));
}
