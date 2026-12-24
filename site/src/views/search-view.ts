import type { Catalog } from "../catalog-types.ts";
import { addMarketplaceCommand } from "../commands.ts";
import { t } from "../i18n/i18n.ts";
import { inDefaultOrder } from "../search/default-order.ts";
import { cardView } from "./card-view.ts";
import { commandView } from "./command-view.ts";
import { element } from "./element.ts";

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

export function searchView({ marketplace, artifacts }: Catalog): Node[] {
  return [
    pageTitle(),
    element("p", { class: "intro" }, t("page.intro", { marketplace })),
    element(
      "section",
      { class: "setup", "aria-labelledby": "setup-title" },
      element("h2", { id: "setup-title" }, t("setup.title")),
      element("p", {}, t("setup.hint")),
      commandView(addMarketplaceCommand),
    ),
    element(
      "section",
      { "aria-labelledby": "catalog-title" },
      element("h2", { id: "catalog-title" }, t("catalog.title")),
      element(
        "ul",
        { class: "cards", role: "list" },
        ...inDefaultOrder(artifacts).map((artifact) =>
          cardView(artifact, marketplace),
        ),
      ),
    ),
  ];
}

function pageTitle(): HTMLElement {
  return element("h1", {}, t("page.title"));
}
