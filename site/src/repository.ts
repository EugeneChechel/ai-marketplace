export const REPOSITORY = "EugeneChechel/ai-marketplace";
export const REPOSITORY_URL = `https://github.com/${REPOSITORY}`;

/** A plugin links to its directory, everything else to its file. */
export function sourceUrl(sourcePath: string): string {
  const manifest = "/.claude-plugin/plugin.json";
  return sourcePath.endsWith(manifest)
    ? `${REPOSITORY_URL}/tree/main/${sourcePath.slice(0, -manifest.length)}`
    : `${REPOSITORY_URL}/blob/main/${sourcePath}`;
}
