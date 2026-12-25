import { expect, it } from "vitest";
import { parseHash, toHash } from "../../src/view-state.ts";

it("restores what it stored", () => {
  const state = {
    query: "c++ & café #1",
    types: ["agent" as const, "skill" as const],
    categories: ["code-review"],
  };
  expect(parseHash(toHash(state))).toEqual(state);
});

it("uses a short hash for the empty view", () => {
  expect(toHash({ query: "  ", types: [], categories: [] })).toBe("#/");
});

it.each(["", "#", "#/", "#/?type=virus"])(
  "reads %j as the empty view",
  (hash) => {
    expect(parseHash(hash)).toEqual({ query: "", types: [], categories: [] });
  },
);
