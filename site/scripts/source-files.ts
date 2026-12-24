import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse as parseYaml } from "yaml";

export type Fields = Record<string, unknown>;

/** A mistake in a repository file that must stop the build. */
export class SourceError extends Error {
  readonly file: string;

  constructor(file: string, message: string) {
    super(message);
    this.file = file;
  }
}

export function readText(root: string, file: string): string {
  const path = join(root, file);
  if (!existsSync(path)) throw new SourceError(file, "File not found");
  return readFileSync(path, "utf8");
}

export function readJson(root: string, file: string): Fields {
  return parseFields(file, readText(root, file), JSON.parse);
}

export function readMarkdown(
  root: string,
  file: string,
): { fields: Fields; body: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(
    readText(root, file),
  );
  if (!match) throw new SourceError(file, "Missing frontmatter block");
  return {
    fields: parseFields(file, match[1] ?? "", parseYaml),
    body: match.input.slice(match[0].length),
  };
}

export function requireString(
  file: string,
  fields: Fields,
  key: string,
): string {
  const value = fields[key];
  if (typeof value !== "string" || value.trim() === "") {
    throw new SourceError(file, `"${key}" must be a non-empty string`);
  }
  return value.trim();
}

function parseFields(
  file: string,
  text: string,
  parse: (text: string) => unknown,
): Fields {
  let value: unknown;
  try {
    value = parse(text);
  } catch (error) {
    throw new SourceError(file, `File cannot be parsed: ${String(error)}`);
  }
  if (!isFields(value))
    throw new SourceError(file, "Expected an object with named fields");
  return value;
}

export function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
