import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { generateCatalog } from "../../scripts/generate-catalog.ts";
import {
  AGENT,
  createMarketplace,
  MANIFEST,
  MARKETPLACE,
  SKILL,
} from "./temp-marketplace.ts";

const json = JSON.stringify;

describe("generateCatalog", () => {
  it("lists a plugin, its skill, and its agent with metadata", () => {
    const { catalog, problems } = generateCatalog(createMarketplace());

    expect(problems).toEqual([]);
    expect(catalog).toEqual({
      marketplace: "test-tools",
      artifacts: [
        {
          id: "demo",
          type: "plugin",
          name: "demo",
          plugin: "demo",
          version: "1.2.0",
          description: "Demo plugin",
          category: "quality",
          keywords: ["sample"],
          sourcePath: MANIFEST,
          searchText: "Demo Reads a guide. 1.2.0 Faster startup",
        },
        {
          id: "demo/skill/review",
          type: "skill",
          name: "review",
          plugin: "demo",
          version: "1.2.0",
          description: "Reviews code",
          category: "quality",
          keywords: ["sample"],
          sourcePath: SKILL,
          searchText: "Review Check the diff.",
        },
        {
          id: "demo/agent/checker",
          type: "agent",
          name: "checker",
          plugin: "demo",
          version: "1.2.0",
          description: "Checks plans",
          category: "quality",
          keywords: ["sample"],
          sourcePath: AGENT,
          searchText: "You check plans.",
        },
      ],
    });
  });

  it("uses the file name when an agent has no name and skips other files", () => {
    const root = createMarketplace({
      [AGENT]: "---\ndescription: Checks plans\n---\nBody",
      "plugins/demo/agents/notes.txt": "Not an agent",
    });
    const { catalog, problems } = generateCatalog(root);
    expect(problems).toEqual([]);
    expect(
      catalog.artifacts.filter(({ type }) => type === "agent"),
    ).toMatchObject([{ id: "demo/agent/checker" }]);
  });

  it("lists the real hello-world plugin", () => {
    const { catalog, problems } = generateCatalog(
      resolve(import.meta.dirname, "../../.."),
    );

    expect(problems).toEqual([]);
    expect(catalog.artifacts.map(({ id }) => id)).toEqual(
      expect.arrayContaining([
        "hello-world",
        "hello-world/skill/hello",
        "sdd-engineering/agent/spec-creator",
      ]),
    );
  });

  it("uses the directory name when a skill has no name", () => {
    const root = createMarketplace({
      [SKILL]: "---\ndescription: Reviews code\n---\nBody",
    });
    expect(generateCatalog(root).catalog.artifacts[1]?.id).toBe(
      "demo/skill/review",
    );
  });

  it("reads a single skill at the plugin root when there is no skills directory", () => {
    const root = createMarketplace({
      [SKILL]: undefined,
      "plugins/demo/SKILL.md":
        "---\nname: solo\ndescription: Only skill\n---\nBody",
    });
    expect(generateCatalog(root).catalog.artifacts[1]?.id).toBe(
      "demo/skill/solo",
    );
  });

  it("accepts Windows line endings and a plugin without documentation", () => {
    const root = createMarketplace({
      [SKILL]:
        "---\r\nname: review\r\ndescription: Reviews code\r\n---\r\nBody",
      [AGENT]: undefined,
      "plugins/demo/README.md": undefined,
      "plugins/demo/CHANGELOG.md": undefined,
    });
    const { catalog, problems } = generateCatalog(root);
    expect(problems).toEqual([]);
    expect(catalog.artifacts.map(({ searchText }) => searchText)).toEqual([
      "",
      "Body",
    ]);
  });

  it.each<[string, Record<string, string | undefined>, string, RegExp]>([
    [
      "marketplace is missing",
      { [MARKETPLACE]: undefined },
      MARKETPLACE,
      /not found/,
    ],
    [
      "marketplace is not valid JSON",
      { [MARKETPLACE]: "{" },
      MARKETPLACE,
      /cannot be parsed/,
    ],
    [
      "marketplace has no plugin list",
      { [MARKETPLACE]: json({ name: "x" }) },
      MARKETPLACE,
      /"plugins"/,
    ],
    [
      "plugin manifest is missing",
      { [MANIFEST]: undefined },
      MANIFEST,
      /not found/,
    ],
    [
      "plugin manifest is not valid JSON",
      { [MANIFEST]: "{" },
      MANIFEST,
      /cannot be parsed/,
    ],
    [
      "source is outside ./plugins/",
      {
        [MARKETPLACE]: json({
          name: "x",
          plugins: [{ name: "demo", source: "./plugins/../demo" }],
        }),
      },
      MARKETPLACE,
      /"demo".*inside \.\/plugins\//,
    ],
    [
      "source is remote",
      {
        [MARKETPLACE]: json({
          name: "x",
          plugins: [
            { name: "demo", source: { source: "github", repo: "a/b" } },
          ],
        }),
      },
      MARKETPLACE,
      /inside \.\/plugins\//,
    ],
    [
      "manifest name differs from the marketplace entry",
      {
        [MANIFEST]: json({
          name: "other",
          version: "1.0.0",
          description: "Demo",
        }),
      },
      MANIFEST,
      /"other".*"demo"/,
    ],
    [
      "plugin has no version",
      { [MANIFEST]: json({ name: "demo", description: "Demo" }) },
      MANIFEST,
      /"version"/,
    ],
    [
      "plugin has no description",
      {
        [MANIFEST]: json({ name: "demo", version: "1.0.0", description: " " }),
      },
      MANIFEST,
      /"description"/,
    ],
    [
      "skill has no description",
      { [SKILL]: "---\nname: review\n---\nBody" },
      SKILL,
      /"description"/,
    ],
    [
      "agent has no description",
      { [AGENT]: "---\nname: checker\n---\nBody" },
      AGENT,
      /"description"/,
    ],
    ["skill has no frontmatter", { [SKILL]: "# Review" }, SKILL, /frontmatter/],
    [
      "skill frontmatter is invalid YAML",
      { [SKILL]: "---\nname: [\n---\nBody" },
      SKILL,
      /cannot be parsed/,
    ],
    [
      "two skills have the same name",
      {
        "plugins/demo/skills/second/SKILL.md":
          "---\nname: review\ndescription: Copy\n---\nBody",
      },
      "plugins/demo/skills/second/SKILL.md",
      /duplicate id "demo\/skill\/review"/i,
    ],
  ])("reports the file when the %s", (_case, overrides, file, message) => {
    const { problems } = generateCatalog(createMarketplace(overrides));
    expect(problems).toEqual([
      { file, message: expect.stringMatching(message) },
    ]);
  });

  it("reports every problem in one run", () => {
    const root = createMarketplace({
      [SKILL]: "# Review",
      "plugins/demo/skills/second/SKILL.md": "# Second",
    });
    expect(generateCatalog(root).problems).toHaveLength(2);
  });
});
