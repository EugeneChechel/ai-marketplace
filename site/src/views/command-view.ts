import { t } from "../i18n/i18n.ts";
import { element } from "./element.ts";

const CONFIRMATION_MS = 2000;

/** A command with a button that copies it and confirms the result. */
export function commandView(command: string): HTMLElement {
  const button = element(
    "button",
    { type: "button", "aria-label": t("copy.label", { command }) },
    t("copy.action"),
  );
  const status = element("p", { class: "command-status", role: "status" });
  let resetTimer: number | undefined;

  button.addEventListener("click", async () => {
    window.clearTimeout(resetTimer);
    try {
      await navigator.clipboard.writeText(command);
    } catch {
      status.textContent = t("copy.failed");
      return;
    }
    status.textContent = t("copy.done");
    resetTimer = window.setTimeout(
      () => (status.textContent = ""),
      CONFIRMATION_MS,
    );
  });

  return element(
    "div",
    { class: "command" },
    element("code", {}, command),
    button,
    status,
  );
}
