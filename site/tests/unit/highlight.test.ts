import { expect, it } from "vitest";
import {
  excerpt,
  hasMatch,
  highlight,
  shorten,
} from "../../src/search/highlight.ts";

const words = new Set(["plan"]);

it("marks whole matched words and keeps the text unchanged", () => {
  const text = "Plan, then planning: <b>plan</b>";
  const parts = highlight(text, words);
  expect(parts.map((part) => part.text).join("")).toBe(text);
  expect(parts.filter(({ matched }) => matched).map((p) => p.text)).toEqual([
    "Plan",
    "plan",
  ]);
});

it("finds nothing without matched words", () => {
  expect(hasMatch("plan", new Set())).toBe(false);
  expect(excerpt("no match", words)).toBeUndefined();
});

it("cuts an excerpt around the first match at word boundaries", () => {
  const text = `${"before ".repeat(40)}plan ${"after ".repeat(40)}`.trim();
  const result = excerpt(text, words) ?? "";
  expect(result).toMatch(/^… before .*\bplan\b.* after …$/);
  expect(result.length).toBeLessThan(180);
});

it("keeps a short text whole", () => {
  expect(excerpt("one plan", words)).toBe("one plan");
});

it("shortens only a long text", () => {
  expect(shorten("word ".repeat(50).trim())).toHaveLength(249);
  expect(shorten("word ".repeat(100))).toMatch(/^(word ){39}word …$/);
});
