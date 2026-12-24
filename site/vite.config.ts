import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "/ai-marketplace/",
  test: { include: ["tests/unit/**/*.test.ts"] },
});
