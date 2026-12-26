import { defineConfig, devices } from "@playwright/test";

const basePort = Number(process.env.E2E_PORT ?? 18080);

const browsers = {
  chromium: devices["Desktop Chrome"],
  firefox: devices["Desktop Firefox"],
  webkit: devices["Desktop Safari"],
  "mobile-chromium": devices["Pixel 7"],
  "mobile-webkit": devices["iPhone 15"],
  "mobile-firefox": {
    ...devices["Desktop Firefox"],
    viewport: { width: 393, height: 851 },
    hasTouch: true,
  },
};

const urls = Object.keys(browsers).map(
  (_, index) => `http://127.0.0.1:${basePort + index}`,
);

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    trace: "retain-on-failure",
  },
  // One server per project: the server rate-limits new tables per IP.
  webServer: urls.map((url, index) => ({
    command: "../trickster-server",
    env: { ADDR: `127.0.0.1:${basePort + index}` },
    url,
  })),
  projects: Object.entries(browsers).map(([name, device], index) => ({
    name,
    use: { ...device, baseURL: urls[index] },
  })),
});
