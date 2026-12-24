import { defineConfig, devices } from "@playwright/test";

const url = "http://localhost:4173/ai-marketplace/";

export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: Boolean(process.env["CI"]),
  use: { baseURL: url },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run preview -- --port 4173 --strictPort",
    url,
    reuseExistingServer: false,
  },
});
