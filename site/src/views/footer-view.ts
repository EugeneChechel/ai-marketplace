import { t } from "../i18n/i18n.ts";
import { REPOSITORY_URL } from "../repository.ts";
import { element } from "./element.ts";

export function footerView(commit: string): HTMLElement {
  return element(
    "footer",
    {},
    element("a", { href: REPOSITORY_URL }, t("footer.source")),
    " · ",
    element(
      "a",
      { href: `${REPOSITORY_URL}/commit/${commit}` },
      t("footer.build", { commit: commit.slice(0, 7) }),
    ),
  );
}
