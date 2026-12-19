import { defineConfig, devices } from "@playwright/test";

const IPAD_VIEWPORT = { viewport: { width: 1024, height: 1366 }, hasTouch: true };

export default defineConfig({
  testDir: "e2e",
  // Fewer parallel browsers: iPad WebKit clicks timed out under full parallel load.
  workers: 2,
  use: { baseURL: "http://localhost:8100" },
  webServer: {
    command: "SAFETY_CHECKS_PER_MINUTE=100000 STORY_TURNS_PER_MINUTE=100000 LLM_MODE=fake uv run --project ../backend uvicorn app.main:app --port 8100",
    cwd: "../backend",
    url: "http://localhost:8100/api/health",
    reuseExistingServer: false,
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
    { name: "ipad-chromium", use: { ...IPAD_VIEWPORT, browserName: "chromium" } },
    { name: "ipad-webkit", use: { ...IPAD_VIEWPORT, browserName: "webkit" } },
  ],
});
