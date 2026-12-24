import { expect, it } from "vitest";
import type { Artifact } from "../../src/catalog-types.ts";
import { inDefaultOrder } from "../../src/search/default-order.ts";

const artifact = (type: Artifact["type"], name: string): Artifact => ({
  id: `${type}/${name}`,
  type,
  name,
  plugin: "demo",
  version: "1.0.0",
  description: "",
  keywords: [],
  sourcePath: "",
  searchText: "",
});

it("puts plugins first and sorts by name", () => {
  const input = [
    artifact("skill", "alpha"),
    artifact("plugin", "zeta"),
    artifact("agent", "Beta"),
    artifact("plugin", "eta"),
  ];
  expect(inDefaultOrder(input).map(({ name }) => name)).toEqual([
    "eta",
    "zeta",
    "alpha",
    "Beta",
  ]);
});
