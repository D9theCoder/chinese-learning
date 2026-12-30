import { defineConfig } from "vitest/config";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Unit files share workers, except those that mock modules: a shared module graph would hand one file's mocks, or the real module, to another.
// Component and property files stay isolated too; reused workers make them fail at random.
const mocked = readdirSync(new URL("tests/unit", import.meta.url))
  .filter((name) => name.endsWith(".test.ts") && readFileSync(new URL(`tests/unit/${name}`, import.meta.url), "utf8").includes("vi.mock("))
  .map((name) => `tests/unit/${name}`);

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  test: {
    environment: "node",
    setupFiles: ["tests/setup.ts"],
    projects: [
      { extends: true, test: { name: "shared", include: ["tests/unit/**/*.test.ts"], exclude: mocked, isolate: false } },
      { extends: true, test: { name: "isolated", include: [...mocked, "tests/properties/**/*.test.{ts,tsx}", "tests/components/**/*.test.tsx"] } },
    ],
  },
});
