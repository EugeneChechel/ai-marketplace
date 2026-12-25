import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { generateCatalog } from "../../scripts/generate-catalog.ts";
import type { Artifact } from "../../src/catalog-types.ts";
import { createSearch, type Filters } from "../../src/search/search.ts";

const ALL: Filters = { types: [], categories: [] };

function artifact(name: string, overrides: Partial<Artifact> = {}): Artifact {
  const type = overrides.type ?? "skill";
  return {
    id: `demo/${type}/${name}`,
    type,
    name,
    plugin: "demo",
    version: "1.0.0",
    description: "",
    keywords: [],
    sourcePath: "",
    searchText: "",
    ...overrides,
  };
}

const names = (
  artifacts: Artifact[],
  query: string,
  filters: Partial<Filters> = {},
) =>
  createSearch(artifacts)(query, { ...ALL, ...filters }).map(
    ({ artifact }) => artifact.name,
  );

describe("matching", () => {
  it("ranks name, keywords, description, and full text in this order", () => {
    const input = [
      artifact("a", { searchText: "deploy" }),
      artifact("b", { description: "deploy" }),
      artifact("c", { keywords: ["deploy"] }),
      artifact("deploy"),
    ];
    expect(names(input, "deploy")).toEqual(["deploy", "c", "b", "a"]);
  });

  it("puts an artifact that matches more words first", () => {
    const input = [
      artifact("deploy"),
      artifact("release", { description: "Deploy to staging" }),
    ];
    expect(names(input, "deploy staging")).toEqual(["release", "deploy"]);
  });

  it("matches the start of a word, any case, and a small typo", () => {
    const input = [artifact("typescript"), artifact("zod")];
    for (const query of ["TYPE", "typescrpt", "typescript!"])
      expect(names(input, query)).toEqual(["typescript"]);
  });

  it("allows no typo in a short word", () => {
    expect(names([artifact("zod")], "zad")).toEqual([]);
  });

  it("ignores filler words", () => {
    const input = [artifact("zod"), artifact("skill-for-need")];
    expect(names(input, "I need a skill for zod")).toEqual(["zod"]);
  });

  it.each(["", "   ", "I need a skill for"])(
    "shows everything in the default order for %j",
    (query) => {
      const input = [artifact("b"), artifact("z", { type: "plugin" })];
      expect(names(input, query)).toEqual(["z", "b"]);
    },
  );

  it("treats special characters as text", () => {
    expect(names([artifact("zod")], "<img src=x> .* \\ (")).toEqual([]);
  });

  it("returns the matched words of the artifact", () => {
    const [result] = createSearch([artifact("typescript")])("typ", ALL);
    expect(result?.matchedWords).toEqual(new Set(["typescript"]));
  });
});

describe("filters", () => {
  const input = [
    artifact("one", { type: "skill", category: "research" }),
    artifact("two", { type: "agent", category: "research" }),
    artifact("three", { type: "agent", category: "workflow" }),
    artifact("four", { type: "plugin" }),
  ];

  it("widens within a filter and narrows across filters", () => {
    expect(names(input, "", { types: ["skill", "agent"] })).toHaveLength(3);
    expect(
      names(input, "", { types: ["agent"], categories: ["research"] }),
    ).toEqual(["two"]);
  });

  it("applies to a query", () => {
    expect(names(input, "one two", { types: ["agent"] })).toEqual(["two"]);
  });
});

describe("the real catalog", () => {
  const { catalog } = generateCatalog(resolve(import.meta.dirname, "../../.."));
  const search = createSearch(catalog.artifacts);

  it.each([
    ["write a specification", "spec-creator"],
    ["plan a feature", "implementation-planner"],
    ["review architecture", "architecture-reviewer"],
    ["find evidence on the web", "researcher"],
    ["I need a skill for unit testing", "unit-testing"],
    ["react component tests", "react-testing-library"],
    ["database schema design", "postgresql-table-design"],
    ["validate user input", "security"],
    ["draw a diagram", "mermaid-diagram"],
    ["owasp", "security"],
    ["next.js app router", "next-best-practices"],
    ["fastify routes", "fastify-best-practices"],
    ["layered backend", "onion-architecture"],
    ["check the code against the plan", "plan-verifier"],
    ["cost of the workflow", "workflow-retro"],
    ["run an approved plan", "run-plan"],
    ["migrations", "drizzle-orm-patterns"],
    ["frontend folder structure", "frontend-ui-architecture"],
    ["typescrpt types", "typescript-expert"],
    ["hello", "hello"],
  ])("finds %j in the top three", (query, expected) => {
    const top = search(query, ALL).slice(0, 3);
    expect(top.map(({ artifact }) => artifact.name)).toContain(expected);
  });
});
