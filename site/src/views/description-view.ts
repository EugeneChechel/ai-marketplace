import { t } from "../i18n/i18n.ts";
import { shorten } from "../search/highlight.ts";
import { element } from "./element.ts";

/** A description that is cut when it is long, with a button that shows the rest. */
export function descriptionView(
  text: string,
  name: string,
  mark: (text: string) => (Node | string)[],
): HTMLElement[] {
  const short = shorten(text);
  const paragraph = element(
    "p",
    { class: "card-description", lang: "en" },
    ...mark(short),
  );
  if (short === text) return [paragraph];

  const button = element("button", { type: "button", class: "more" });
  let expanded = false;
  const update = () => {
    paragraph.replaceChildren(...mark(expanded ? text : short));
    button.textContent = t(expanded ? "card.less" : "card.more");
    button.setAttribute("aria-label", `${button.textContent}: ${name}`);
    button.setAttribute("aria-expanded", String(expanded));
  };
  button.addEventListener("click", () => {
    expanded = !expanded;
    update();
  });
  update();
  return [paragraph, button];
}
