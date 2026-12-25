import { existsSync, readdirSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import type { Artifact } from "../src/catalog-types.ts";
import { toPlainText } from "./plain-text.ts";
import {
  readJson,
  readMarkdown,
  readText,
  requireString,
  SourceError,
} from "./source-files.ts";

export interface PluginEntry {
  name: string;
  /** Plugin directory, relative to the repository root. */
  directory: string;
  category?: string;
}

/** Turns a file into an artifact, or reports its SourceError and returns undefined. */
export type Attempt = <T>(read: () => T) => T | undefined;

export function parsePlugin(
  root: string,
  entry: PluginEntry,
  attempt: Attempt,
): Artifact[] {
  const plugin = attempt(() => readPlugin(root, entry));
  if (!plugin) return [];

  const components = [
    ...findSkillFiles(root, entry.directory).map((file) =>
      attempt(() =>
        readComponent(root, file, plugin, "skill", basename(dirname(file))),
      ),
    ),
    ...findAgentFiles(root, entry.directory).map((file) =>
      attempt(() =>
        readComponent(root, file, plugin, "agent", basename(file, ".md")),
      ),
    ),
  ];
  return [plugin, ...components.filter((component) => component !== undefined)];
}

function readPlugin(
  root: string,
  { name, directory, category }: PluginEntry,
): Artifact {
  const file = `${directory}/.claude-plugin/plugin.json`;
  const manifest = readJson(root, file);
  const manifestName = requireString(file, manifest, "name");
  if (manifestName !== name) {
    throw new SourceError(
      file,
      `Name "${manifestName}" must match "${name}" in marketplace.json`,
    );
  }

  const docs = ["README.md", "CHANGELOG.md"]
    .map((doc) => `${directory}/${doc}`)
    .filter((doc) => existsSync(join(root, doc)))
    .map((doc) => readText(root, doc));

  return {
    id: name,
    type: "plugin",
    name,
    plugin: name,
    version: requireString(file, manifest, "version"),
    description: requireString(file, manifest, "description"),
    ...(category !== undefined && { category }),
    keywords: readKeywords(file, manifest["keywords"]),
    sourcePath: file,
    searchText: toPlainText(docs.join("\n")),
  };
}

/** Reads a skill or an agent: frontmatter with a description, then Markdown. */
function readComponent(
  root: string,
  file: string,
  plugin: Artifact,
  type: "skill" | "agent",
  defaultName: string,
): Artifact {
  const { fields, body } = readMarkdown(root, file);
  const name =
    fields["name"] === undefined
      ? defaultName
      : requireString(file, fields, "name");

  return {
    ...plugin,
    id: `${plugin.name}/${type}/${name}`,
    type,
    name,
    description: requireString(file, fields, "description"),
    sourcePath: file,
    searchText: toPlainText(body),
  };
}

/** Claude Code loads a root SKILL.md only when the plugin has no skills directory. */
function findSkillFiles(root: string, directory: string): string[] {
  const skillsDirectory = `${directory}/skills`;
  const candidates = existsSync(join(root, skillsDirectory))
    ? readdirSync(join(root, skillsDirectory))
        .sort()
        .map((name) => `${skillsDirectory}/${name}/SKILL.md`)
    : [`${directory}/SKILL.md`];
  return candidates.filter((file) => existsSync(join(root, file)));
}

function findAgentFiles(root: string, directory: string): string[] {
  const agentsDirectory = `${directory}/agents`;
  if (!existsSync(join(root, agentsDirectory))) return [];
  return readdirSync(join(root, agentsDirectory))
    .filter((name) => name.endsWith(".md"))
    .sort()
    .map((name) => `${agentsDirectory}/${name}`);
}

function readKeywords(file: string, value: unknown): string[] {
  if (value === undefined) return [];
  if (
    !Array.isArray(value) ||
    !value.every((keyword) => typeof keyword === "string")
  ) {
    throw new SourceError(file, '"keywords" must be a list of strings');
  }
  return value;
}
