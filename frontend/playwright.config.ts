import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  use: { baseURL: "http://localhost:8000" },
  webServer: {
    command: "uv run --project ../backend uvicorn app.main:app --port 8000",
    cwd: "../backend",
    url: "http://localhost:8000/api/health",
    reuseExistingServer: true,
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
});
