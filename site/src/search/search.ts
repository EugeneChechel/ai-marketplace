import MiniSearch, { type SearchOptions } from "minisearch";
import type { Artifact, ArtifactType } from "../catalog-types.ts";
import stopWords from "../../data/stop-words.en.json";
import { inDefaultOrder } from "./default-order.ts";

export interface Filters {
  types: ArtifactType[];
  categories: string[];
}

export interface Result {
  artifact: Artifact;
  /** Lowercase words of the artifact that matched the query. */
  matchedWords: ReadonlySet<string>;
}

export type Search = (query: string, filters: Filters) => Result[];

/** Spaces and punctuation, the same rule that MiniSearch uses for the index. */
const SEPARATORS = /[\n\r\p{Z}\p{P}]+/u;
const FILLER = new Set(stopWords);
const SUMMARY_FIELDS = ["name", "keywords", "description"];
const OPTIONS: SearchOptions = {
  boost: { name: 8, keywords: 4, description: 3, searchText: 1 },
  prefix: true,
  fuzzy: (word) => (word.length >= 5 ? 1 : false),
  weights: { prefix: 0.5, fuzzy: 0.1 },
};
const NO_MATCHES: ReadonlySet<string> = new Set();

/** Builds the index once and returns a function that searches it. */
export function createSearch(artifacts: Artifact[]): Search {
  const index = new MiniSearch<Artifact>({
    fields: [...SUMMARY_FIELDS, "searchText"],
    extractField: (artifact, field) => {
      const value = artifact[field as keyof Artifact];
      return Array.isArray(value) ? value.join(" ") : (value ?? "");
    },
  });
  index.addAll(artifacts);
  const byId = new Map(artifacts.map((artifact) => [artifact.id, artifact]));

  return (query, filters) =>
    find(query).filter(({ artifact }) => matchesFilters(artifact, filters));

  function find(query: string): Result[] {
    const words = meaningfulWords(query);
    if (words.length === 0) {
      return inDefaultOrder(artifacts).map((artifact) => ({
        artifact,
        matchedWords: NO_MATCHES,
      }));
    }
    const text = words.join(" ");
    const inSummary = new Map(
      index
        .search(text, { ...OPTIONS, fields: SUMMARY_FIELDS })
        .map(({ id, queryTerms }) => [id as string, queryTerms.length]),
    );
    return index
      .search(text, OPTIONS)
      .map((match) => ({
        ...match,
        // A word in the name, keywords, or description counts twice.
        rank:
          match.queryTerms.length + (inSummary.get(match.id as string) ?? 0),
      }))
      .toSorted((a, b) => b.rank - a.rank || b.score - a.score)
      .flatMap(({ id, terms }) => {
        const artifact = byId.get(id as string);
        return artifact ? [{ artifact, matchedWords: new Set(terms) }] : [];
      });
  }
}

/** Splits a query the same way as the index and removes filler words. */
export function meaningfulWords(query: string): string[] {
  const words = query.toLowerCase().split(SEPARATORS);
  return [...new Set(words)].filter((word) => word && !FILLER.has(word));
}

/** Values within one filter widen the results. The two filters narrow them. */
function matchesFilters(
  { type, category }: Artifact,
  { types, categories }: Filters,
): boolean {
  return (
    (types.length === 0 || types.includes(type)) &&
    (categories.length === 0 ||
      (category !== undefined && categories.includes(category)))
  );
}
