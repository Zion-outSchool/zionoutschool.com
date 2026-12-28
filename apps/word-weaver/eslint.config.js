import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";
import hooks from "eslint-plugin-react-hooks";
import react from "eslint-plugin-react";
export default tseslint.config(
  { ignores: ["archive/**", "dist/**", "node_modules/**", "coverage/**"] },
  {
    files: ["src/**/*.js", "src/**/*.jsx"],
    ...js.configs.recommended,
    languageOptions: {
      globals: globals.browser,
      parserOptions: {
        ecmaVersion: 2022,
        sourceType: "module",
        ecmaFeatures: { jsx: true },
      },
    },
    plugins: { react },
    rules: {
      "no-unused-vars": "off",
      "react/jsx-uses-vars": "error",
      "react/jsx-uses-react": "error",
    },
  },
  {
    files: [
      "src/**/*.ts",
      "src/**/*.tsx",
      "supabase/functions/**/*.ts",
      "tests/platform/**/*.ts",
      "tests/platform/**/*.tsx",
    ],
    extends: [...tseslint.configs.recommended],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node, Deno: "readonly" },
    },
    plugins: { "react-hooks": hooks },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
  {
    files: ["tests/**/*.js", "scripts/**/*.js", "*.config.js"],
    languageOptions: { globals: globals.node },
  },
);
