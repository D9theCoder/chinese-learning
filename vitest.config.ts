import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts", "tests/properties/**/*.test.{ts,tsx}", "tests/components/**/*.test.tsx"],
    setupFiles: ["tests/setup.ts"],
  },
});
