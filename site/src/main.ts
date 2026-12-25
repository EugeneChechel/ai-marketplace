import type { Catalog } from "./catalog-types.ts";
import { t } from "./i18n/i18n.ts";
import "./styles.css";
import { element } from "./views/element.ts";
import { footerView } from "./views/footer-view.ts";
import { errorView, loadingView, searchView } from "./views/search-view.ts";

const main = element("main");
document.title = t("page.title");
document.body.append(main, footerView(import.meta.env.VITE_COMMIT));
void showCatalog();

async function showCatalog(): Promise<void> {
  main.replaceChildren(...loadingView());
  try {
    main.replaceChildren(...searchView(await loadCatalog()));
  } catch (error) {
    console.error(error);
    main.replaceChildren(...errorView(() => void showCatalog()));
  }
}

async function loadCatalog(): Promise<Catalog> {
  // The commit in the URL stops browsers from showing a cached catalog of an older build.
  const response = await fetch(
    `${import.meta.env.BASE_URL}data/catalog.json?v=${import.meta.env.VITE_COMMIT}`,
  );
  if (!response.ok)
    throw new Error(`Catalog request failed with status ${response.status}`);
  return (await response.json()) as Catalog;
}
