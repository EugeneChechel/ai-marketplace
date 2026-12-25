import type { ArtifactType } from "./catalog-types.ts";
import type { Filters } from "./search/search.ts";

export interface ViewState extends Filters {
  query: string;
}

const TYPES: readonly string[] = [
  "plugin",
  "skill",
  "agent",
  "command",
  "hook",
  "mcp",
] satisfies ArtifactType[];

/** Reads a hash such as `#/?q=tests&type=skill&type=agent`. */
export function parseHash(hash: string): ViewState {
  const start = hash.indexOf("?");
  const params = new URLSearchParams(start < 0 ? "" : hash.slice(start));
  return {
    query: params.get("q") ?? "",
    types: params.getAll("type").filter(isType),
    categories: params.getAll("category"),
  };
}

export function toHash({ query, types, categories }: ViewState): string {
  const params = new URLSearchParams();
  if (query.trim()) params.set("q", query.trim());
  for (const type of types) params.append("type", type);
  for (const category of categories) params.append("category", category);
  return params.size > 0 ? `#/?${params}` : "#/";
}

function isType(value: string): value is ArtifactType {
  return TYPES.includes(value);
}
