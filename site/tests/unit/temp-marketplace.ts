import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { onTestFinished } from "vitest";

export const MARKETPLACE = ".claude-plugin/marketplace.json";
export const MANIFEST = "plugins/demo/.claude-plugin/plugin.json";
export const AGENT = "plugins/demo/agents/checker.md";
export const SKILL = "plugins/demo/skills/review/SKILL.md";

/** A valid marketplace with one plugin, one skill, and one agent. */
export const validFiles: Record<string, string> = {
  [MARKETPLACE]: JSON.stringify({
    name: "test-tools",
    plugins: [{ name: "demo", source: "./plugins/demo", category: "quality" }],
  }),
  [MANIFEST]: JSON.stringify({
    name: "demo",
    version: "1.2.0",
    description: "Demo plugin",
    keywords: ["sample"],
  }),
  "plugins/demo/README.md": "# Demo\n\nReads a [guide](docs/guide.md).",
  "plugins/demo/CHANGELOG.md": "## 1.2.0\n\n- Faster startup",
  [AGENT]:
    "---\nname: checker\ndescription: Checks plans\ntools: Read\n---\n\nYou check plans.",
  [SKILL]:
    "---\nname: review\ndescription: Reviews code\n---\n\n# Review\n\nCheck the `diff`.",
};

/** Writes files to a temporary root. An `undefined` override removes a file. */
export function createMarketplace(
  overrides: Record<string, string | undefined> = {},
): string {
  const root = mkdtempSync(join(tmpdir(), "marketplace-"));
  onTestFinished(() => rmSync(root, { recursive: true }));

  for (const [path, content] of Object.entries({
    ...validFiles,
    ...overrides,
  })) {
    if (content === undefined) continue;
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  return root;
}
