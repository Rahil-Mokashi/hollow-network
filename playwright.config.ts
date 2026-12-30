import { defineConfig } from "@playwright/test";

const PORT = 4183;

export default defineConfig({
  testDir: "e2e",
  // Continuous integration has no GPU. Software rendering is slow, so waits are long and tests run one at a time.
  timeout: 180_000,
  expect: { timeout: 30_000 },
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    viewport: { width: 1366, height: 768 },
    launchOptions: {
      // Set CHROMIUM_PATH to use a browser that is already installed instead of Playwright's own.
      executablePath: process.env.CHROMIUM_PATH,
      args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
    },
  },
  webServer: {
    command: `npm run preview -- --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: false,
  },
});
