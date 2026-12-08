// ESLint for the web page's JavaScript and the check tools' configuration files.
import js from "@eslint/js";
import globals from "globals";

export default [
  // Folders that git ignores and tools write.
  {
    ignores: [
      ".venv/",
      "node_modules/",
      "coverage/",
      "playwright-report/",
      "test-results/",
    ],
  },
  js.configs.recommended,
  {
    files: ["**/*.js"],
    languageOptions: { globals: { ...globals.browser } },
    rules: { complexity: ["error", 15] },
  },
  {
    files: ["*.config.js", "tests/**/*.js"],
    languageOptions: { globals: { ...globals.node } },
  },
];
