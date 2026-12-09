import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: [".preview", "dist", "dist-e2e", "node_modules", "specs", "test-results"] },
  ...tseslint.configs.recommended,
  {
    files: ["**/*.ts"],
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    },
  },
);
