// eslint.config.mjs
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FlatCompat } from "@eslint/eslintrc";

const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

const config = [
  { ignores: [".next/**", "node_modules/**", "next-env.d.ts", "coverage/**", "postcss.config.mjs"] },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    // Type-aware check that catches a forgotten `await` (a Promise in an `if` is always true, which once would have switched rate limiting off).
    files: ["**/*.ts", "**/*.tsx"],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: { "@typescript-eslint/no-misused-promises": ["error", { checksVoidReturn: false }] },
  },
  {
    rules: {
      // Underscore-prefixed names are the project's way to say "intentionally unused" (for example when dropping a field).
      // Plain apostrophes in text are fine in React 19; only characters that could start markup are forbidden.
      "react/no-unescaped-entities": ["error", { forbid: [">", "}"] }],
      // Menu photos are small files from our own cached endpoint or an owner-pasted link, so the image optimizer adds nothing.
      "@next/next/no-img-element": "off",
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", ignoreRestSiblings: true }],
    },
  },
];

export default config;
