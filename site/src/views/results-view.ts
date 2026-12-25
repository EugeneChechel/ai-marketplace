import type { Catalog } from "../catalog-types.ts";
import { t } from "../i18n/i18n.ts";
import { createSearch } from "../search/search.ts";
import { parseHash, toHash, type ViewState } from "../view-state.ts";
import { cardView } from "./card-view.ts";
import { element } from "./element.ts";
import { filterView } from "./filter-view.ts";

const TYPE_ORDER = [
  "plugin",
  "agent",
  "skill",
  "command",
  "hook",
  "mcp",
] as const;

/** Search box, filters, and results. The URL hash stores the current view. */
export function resultsView({ marketplace, artifacts }: Catalog): HTMLElement {
  const search = createSearch(artifacts);
  const types = TYPE_ORDER.filter((type) =>
    artifacts.some((artifact) => artifact.type === type),
  );
  const categories = [
    ...new Set(artifacts.flatMap(({ category }) => category ?? [])),
  ].sort();

  const input = element("input", {
    id: "search",
    type: "search",
    autocomplete: "off",
    spellcheck: "false",
    placeholder: t("search.placeholder"),
  });
  const typeFilter = filterView(
    t("filter.type"),
    "type",
    types.map((type) => ({ value: type, label: t(`types.${type}`) })),
    () => update("push"),
  );
  const categoryFilter = filterView(
    t("filter.category"),
    "category",
    categories.map((category) => ({ value: category, label: category })),
    () => update("push"),
  );
  const count = element("p", { class: "count", role: "status" });
  const clear = element("button", { type: "button" }, t("search.clear"));
  const list = element("ul", { class: "cards", role: "list" });
  const empty = element("p", { class: "empty" }, t("search.empty"));

  input.addEventListener("input", () => update("replace"));
  clear.addEventListener("click", () => {
    apply({ query: "", types: [], categories: [] });
    update("push");
    input.focus();
  });
  // Fires for Back, Forward, and a link or edited address with another hash.
  window.addEventListener("popstate", restore);
  restore();

  return element(
    "section",
    { "aria-labelledby": "catalog-title" },
    element("h2", { id: "catalog-title" }, t("catalog.title")),
    element(
      "search",
      { class: "search" },
      element("label", { for: "search" }, t("search.label")),
      input,
      element(
        "div",
        { class: "filters" },
        typeFilter.root,
        ...(categories.length > 1 ? [categoryFilter.root] : []),
      ),
    ),
    element("div", { class: "summary" }, count, clear),
    empty,
    list,
  );

  function currentState(): ViewState {
    const selected = typeFilter.selected();
    return {
      query: input.value,
      types: types.filter((type) => selected.includes(type)),
      categories: categoryFilter.selected(),
    };
  }

  function apply(state: ViewState): void {
    input.value = state.query;
    typeFilter.select(state.types);
    categoryFilter.select(state.categories);
  }

  function restore(): void {
    apply(parseHash(window.location.hash));
    render();
  }

  /** Typing replaces the history entry. A filter change adds one for Back. */
  function update(history: "push" | "replace"): void {
    const url = toHash(currentState());
    if (history === "push") window.history.pushState(null, "", url);
    else window.history.replaceState(null, "", url);
    render();
  }

  function render(): void {
    const state = currentState();
    const results = search(state.query, state);
    count.textContent = t(results.length === 1 ? "count.one" : "count.other", {
      count: String(results.length),
    });
    clear.hidden = toHash(state) === "#/";
    empty.hidden = results.length > 0;
    list.replaceChildren(
      ...results.map((result) => cardView(result, marketplace)),
    );
  }
}
