import { posix } from "node:path";
import type { Artifact, Catalog } from "../src/catalog-types.ts";
import { type Attempt, parsePlugin, type PluginEntry } from "./parse-plugin.ts";
import {
  type Fields,
  isFields,
  readJson,
  requireString,
  SourceError,
} from "./source-files.ts";

const MARKETPLACE_FILE = ".claude-plugin/marketplace.json";

export interface Problem {
  file: string;
  message: string;
}

export interface GenerationResult {
  catalog: Catalog;
  problems: Problem[];
}

/** Reads a marketplace repository. The catalog is complete only when there are no problems. */
export function generateCatalog(root: string): GenerationResult {
  const problems: Problem[] = [];
  const attempt: Attempt = (read) => {
    try {
      return read();
    } catch (error) {
      if (!(error instanceof SourceError)) throw error;
      problems.push({ file: error.file, message: error.message });
      return undefined;
    }
  };

  const marketplace = attempt(() => readMarketplace(root));
  const artifacts = (marketplace?.plugins ?? []).flatMap((plugin) => {
    const entry = attempt(() => readEntry(plugin));
    return entry ? parsePlugin(root, entry, attempt) : [];
  });
  problems.push(...findDuplicates(artifacts));

  return {
    catalog: { marketplace: marketplace?.name ?? "", artifacts },
    problems,
  };
}

function readMarketplace(root: string): { name: string; plugins: unknown[] } {
  const fields = readJson(root, MARKETPLACE_FILE);
  const plugins = fields["plugins"];
  if (!Array.isArray(plugins))
    throw new SourceError(MARKETPLACE_FILE, '"plugins" must be a list');
  return { name: requireString(MARKETPLACE_FILE, fields, "name"), plugins };
}

function readEntry(value: unknown): PluginEntry {
  const fields: Fields = isFields(value) ? value : {};
  const name = requireString(MARKETPLACE_FILE, fields, "name");
  const source = fields["source"];
  const directory = typeof source === "string" ? posix.join(source) : "";
  if (!/^plugins\/[^/]/.test(directory)) {
    throw new SourceError(
      MARKETPLACE_FILE,
      `Source of "${name}" must be inside ./plugins/`,
    );
  }
  return {
    name,
    directory: directory.replace(/\/$/, ""),
    ...(fields["category"] !== undefined && {
      category: requireString(MARKETPLACE_FILE, fields, "category"),
    }),
  };
}

function findDuplicates(artifacts: Artifact[]): Problem[] {
  const firstFiles = new Map<string, string>();
  return artifacts.flatMap(({ id, sourcePath }) => {
    const firstFile = firstFiles.get(id);
    if (firstFile !== undefined) {
      return [
        {
          file: sourcePath,
          message: `Duplicate id "${id}", already used by ${firstFile}`,
        },
      ];
    }
    firstFiles.set(id, sourcePath);
    return [];
  });
}
