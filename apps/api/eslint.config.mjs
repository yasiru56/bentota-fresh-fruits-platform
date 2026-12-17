import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores(["dist/**", "node_modules/**", "coverage/**", "storage/**"]),
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      // `_name` = intentionally unused (e.g. a destructured field we drop).
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", destructuredArrayIgnorePattern: "^_" },
      ],
    },
  },
]);
