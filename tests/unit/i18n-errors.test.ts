import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import catalog from "@/lib/i18n/messages.id.json";

// These messages reach the screen through a variable, so a search for `t("...")` does not find them.
it("translates every message an error shows to the learner", () => {
  const messages = ["app", "components", "lib"].flatMap((folder) =>
    readdirSync(folder, { recursive: true, encoding: "utf8" })
      .filter((file) => /\.tsx?$/.test(file))
      .flatMap((file) => [...readFileSync(join(folder, file), "utf8").matchAll(/new UserFacingError\(\s*"([^"]+)"/g)].map((match) => match[1])),
  );
  expect(messages.length).toBeGreaterThan(5);
  expect(messages.filter((message) => !(message in catalog))).toEqual([]);
});
