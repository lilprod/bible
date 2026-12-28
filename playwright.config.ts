import { defineConfig, devices } from "@playwright/test";

const PORT = 4174;
const ci = process.env.CI !== undefined;

/** Les tests portent sur le build. Il est écrit à part : il vise de faux MP3, à ne pas publier. */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: ci,
  workers: 4,
  reporter: "list",
  timeout: 30_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: "fr-FR",
    trace: ci ? "retain-on-failure" : "off",
  },
  projects: [
    {
      name: "mobile",
      use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
    },
    { name: "ordinateur", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
  ],
  webServer: {
    command: `npx vite build --outDir dist-e2e && npx vite preview --outDir dist-e2e --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    env: { VITE_AUDIO_BASE_URL: "http://127.0.0.1:4199" },
    reuseExistingServer: false,
  },
});
