import { execFileSync } from "node:child_process";
import { defineConfig } from "vitest/config";

const commit = execFileSync("git", ["rev-parse", "HEAD"], {
  encoding: "utf8",
}).trim();

export default defineConfig({
  base: "/ai-marketplace/",
  build: { license: { fileName: "licenses.md" } },
  define: { "import.meta.env.VITE_COMMIT": JSON.stringify(commit) },
  test: { include: ["tests/unit/**/*.test.ts"] },
});
