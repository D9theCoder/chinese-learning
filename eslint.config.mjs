import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  // Document navigation is intentional: offline shells use HTML precache
  // entries and must not depend on live RSC requests during a cold restart.
  { rules: { "@next/next/no-html-link-for-pages": "off" } },
  globalIgnores([
    ".next/**",
    "node_modules/**",
    "vendor/**",
    ".agents/**",
    ".codex/**",
    "public/sw*",
    "public/hanzi-data/**",
    "**/*.generated.*",
    ".impeccable/**",
    "next-env.d.ts",
  ]),
]);
