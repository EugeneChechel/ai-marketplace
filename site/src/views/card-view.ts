import type { Artifact } from "../catalog-types.ts";
import { installCommand } from "../commands.ts";
import { t } from "../i18n/i18n.ts";
import { commandView } from "./command-view.ts";
import { element } from "./element.ts";

export function cardView(artifact: Artifact, marketplace: string): HTMLElement {
  const { type, name, plugin, version, description } = artifact;
  const origin =
    type === "plugin"
      ? []
      : [element("span", {}, t("card.plugin", { plugin }))];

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
    element("h3", {}, name),
    element("p", { class: "card-description", lang: "en" }, description),
    commandView(installCommand(plugin, marketplace)),
  );
}
