// Playwright for the page in Chromium: end-to-end tests in tests/e2e, against a
// conway-web server started without opening a browser.
import { defineConfig, devices } from "@playwright/test";

const port = 8731;
const startServer =
  "from conway.web.server import make_server; " + `make_server(${port}).serve_forever()`;

export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [["html", { open: "never" }]] : "list",
  use: { baseURL: `http://127.0.0.1:${port}` },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `uv run python -c "${startServer}"`,
    url: `http://127.0.0.1:${port}/`,
    reuseExistingServer: !process.env.CI,
  },
});
