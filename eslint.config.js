// ESLint for the web page's JavaScript and the check tools' configuration files.
import js from "@eslint/js";
import globals from "globals";

export default [
  // Folders that git ignores: ESLint does not read .gitignore.
  {
    ignores: [
      ".venv/",
      ".claude/",
      "briefs/",
      "panels/",
      "planning/",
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
