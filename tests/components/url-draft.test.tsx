// @vitest-environment jsdom
import * as fc from "fast-check";
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { useUrlDraft } from "@/lib/navigation/use-url-draft";

afterEach(cleanup);

it("never loses typed letters, however late the address follows", async () => {
  // Each step types a new text, writes the text to the address, or lets the address catch up.
  const step = fc.oneof(fc.record({ type: fc.string({ minLength: 1, maxLength: 3 }) }), fc.constant("write" as const), fc.constant("arrive" as const));
  await fc.assert(
    fc.property(fc.array(step, { maxLength: 25 }), (steps) => {
      const { result, rerender, unmount } = renderHook(({ term }) => useUrlDraft(term), { initialProps: { term: "" } });
      let typed = "";
      let address = "";
      const late: string[] = [];
      for (const now of steps) {
        if (now === "write") {
          if (typed === (late.at(-1) ?? address)) continue;
          act(() => result.current.willWrite(typed));
          late.push(typed);
        } else if (now === "arrive") {
          if (!late.length) continue;
          address = late.shift()!;
          rerender({ term: address });
        } else {
          typed += now.type;
          act(() => result.current.setDraft(typed));
        }
        expect(result.current.draft).toBe(typed);
      }
      unmount();
    }),
  );
});

it("follows the address when something else changes it", () => {
  const { result, rerender } = renderHook(({ term }) => useUrlDraft(term), { initialProps: { term: "ni" } });
  act(() => result.current.setDraft("niha"));
  rerender({ term: "xue" });
  expect(result.current.draft).toBe("xue");
});
