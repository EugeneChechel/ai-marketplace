import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { generateCatalog } from "./generate-catalog.ts";

const root = resolve(import.meta.dirname, "../..");
const outputDirectory = resolve(import.meta.dirname, "../public/data");

const { catalog, problems } = generateCatalog(root);

if (problems.length > 0) {
  for (const { file, message } of problems)
    console.error(`${file}: ${message}`);
  process.exitCode = 1;
} else {
  mkdirSync(outputDirectory, { recursive: true });
  writeFileSync(join(outputDirectory, "catalog.json"), JSON.stringify(catalog));
  console.log(`Catalog: ${catalog.artifacts.length} artifacts`);
}
