// Lint de Cloud Functions (#168): reglas recomendadas de ESLint y typescript-eslint.
import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["lib/**", "node_modules/**", "jest.config.js"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", caughtErrors: "none" }],
      // Documentos de Firestore sin esquema: se permite `any` con aviso.
      "@typescript-eslint/no-explicit-any": "warn",
    },
  },
);
