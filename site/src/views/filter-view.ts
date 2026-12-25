import { element } from "./element.ts";

export interface FilterView {
  root: HTMLElement;
  selected: () => string[];
  select: (values: string[]) => void;
}

/** A group of checkboxes. No selection means no filter. */
export function filterView(
  legend: string,
  name: string,
  options: { value: string; label: string }[],
  onChange: () => void,
): FilterView {
  const boxes = options.map(({ value, label }) => {
    const box = element("input", { type: "checkbox", name, value });
    box.addEventListener("change", onChange);
    return { box, label: element("label", { class: "chip" }, box, label) };
  });

  return {
    root: element(
      "fieldset",
      { class: "filter" },
      element("legend", {}, legend),
      element("div", { class: "chips" }, ...boxes.map(({ label }) => label)),
    ),
    selected: () =>
      boxes.filter(({ box }) => box.checked).map(({ box }) => box.value),
    select: (values) => {
      for (const { box } of boxes) box.checked = values.includes(box.value);
    },
  };
}
