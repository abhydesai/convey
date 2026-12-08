// Vitest for the page's modules: unit tests in tests/page, coverage of at least 80%.
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/page/**/*.test.js"],
    passWithNoTests: true,
    coverage: {
      provider: "v8",
      include: ["src/convey/web/page/**/*.js"],
      thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
    },
  },
});
