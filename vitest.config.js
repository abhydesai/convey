// Vitest for the page's modules: unit tests in tests/page, coverage of at least 80%.
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/page/**/*.test.js"],
    coverage: {
      provider: "v8",
      include: ["src/convey/web/page/**/*.js"],
      // main.js only connects the controls to the modules; Playwright covers it.
      exclude: ["src/convey/web/page/main.js"],
      thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
    },
  },
});
