import type { Artifact } from "../catalog-types.ts";

/** Order for an empty query: plugins first, then everything by name. */
export function inDefaultOrder(artifacts: Artifact[]): Artifact[] {
  const rank = ({ type }: Artifact) => (type === "plugin" ? 0 : 1);
  return artifacts.toSorted(
    (a, b) =>
      rank(a) - rank(b) ||
      a.name.localeCompare(b.name, "en") ||
      a.id.localeCompare(b.id),
  );
}
