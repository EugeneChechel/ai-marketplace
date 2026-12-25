import { installCommand } from "../commands.ts";
import { t } from "../i18n/i18n.ts";
import { sourceUrl } from "../repository.ts";
import { excerpt, hasMatch, highlight, shorten } from "../search/highlight.ts";
import type { Result } from "../search/search.ts";
import { commandView } from "./command-view.ts";
import { descriptionView } from "./description-view.ts";
import { element } from "./element.ts";

export function cardView(
  { artifact, matchedWords }: Result,
  marketplace: string,
): HTMLElement {
  const { type, name, plugin, version, description, searchText } = artifact;
  const marked = (text: string) =>
    highlight(text, matchedWords).map((part) =>
      part.matched ? element("mark", {}, part.text) : part.text,
    );
  const origin =
    type === "plugin"
      ? []
      : [element("span", {}, t("card.plugin", { plugin }))];
  // Without a visible match, show where the artifact matched.
  const found =
    hasMatch(name, matchedWords) || hasMatch(shorten(description), matchedWords)
      ? undefined
      : (excerpt(description, matchedWords) ??
        excerpt(searchText, matchedWords));

  return element(
    "li",
    { class: "card" },
    element(
      "p",
      { class: "card-meta" },
      element(
        "span",
        { class: "card-type", "data-type": type },
        t(`type.${type}`),
      ),
      ...origin,
      element("span", {}, t("card.version", { version })),
    ),
    element(
      "h3",
      {},
      element("a", { href: sourceUrl(artifact.sourcePath) }, ...marked(name)),
    ),
    ...descriptionView(description, name, marked),
    ...(found
      ? [element("p", { class: "card-excerpt", lang: "en" }, ...marked(found))]
      : []),
    element(
      "div",
      { class: "card-install" },
      commandView(installCommand(plugin, marketplace)),
    ),
  );
}
