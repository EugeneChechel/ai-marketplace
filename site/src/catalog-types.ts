/** Contract between the catalog generator and the site. */
export type ArtifactType =
  "plugin" | "skill" | "agent" | "command" | "hook" | "mcp";

export interface Artifact {
  /** `<plugin>` for a plugin, `<plugin>/<type>/<name>` for everything else. */
  id: string;
  type: ArtifactType;
  name: string;
  plugin: string;
  version: string;
  description: string;
  category?: string;
  keywords: string[];
  /** Path of the source file, relative to the repository root. */
  sourcePath: string;
  /** Plain text of the content, used for full-text search. */
  searchText: string;
}

export interface Catalog {
  marketplace: string;
  artifacts: Artifact[];
}
