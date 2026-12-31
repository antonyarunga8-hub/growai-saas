import { defineConfig, globalIgnores } from "eslint/config";
import vitals from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

export default defineConfig([
  ...vitals, ...typescript,
  { rules: { "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", destructuredArrayIgnorePattern: "^_" }],
    // Full page loads are deliberate after sign-in, workspace switches and account changes: they drop every cached record of the previous identity.
    "@next/next/no-location-assign-relative-destination": "off",
  } },
  globalIgnores([".next/**", "node_modules/**", "growai_app/**", ".data/**", "next-env.d.ts", "test-results/**", "playwright-report/**"]),
]);
