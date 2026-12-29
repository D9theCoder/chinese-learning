import * as fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { clampRect, parsePrefs } from "@/lib/tutor/prefs";
import { normalizeBaseUrl, parseChatCompletions, pruneImages, redactSecrets } from "@/lib/tutor/providers.server";
import { createThinkSplitter, readSse, type SseMessage } from "@/lib/tutor/sse";
import { efforts, limits, type WireMessage } from "@/lib/tutor/types";

vi.mock("server-only", () => ({}));

/** `bytes` as a stream cut at the given places, which may fall inside a character. */
function streamOf(text: string, cuts: readonly number[]) {
  const bytes = new TextEncoder().encode(text);
  const at = [0, ...[...cuts].map((cut) => cut % (bytes.length + 1)).sort((a, b) => a - b), bytes.length];
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (let index = 1; index < at.length; index++) controller.enqueue(bytes.slice(at[index - 1], at[index]));
      controller.close();
    },
  });
}
async function collect<T>(items: AsyncIterable<T>) {
  const out: T[] = [];
  for await (const item of items) out.push(item);
  return out;
}
const cuts = fc.array(fc.nat(), { maxLength: 12 });
const line = fc.string({ unit: fc.constantFrom("a", " ", ":", "好", "🐉", "{", "\t"), maxLength: 8 });
const message = fc.record({ event: fc.option(line, { nil: undefined }), data: fc.array(line, { minLength: 1, maxLength: 3 }) });

describe("event stream", () => {
  it("reads the same messages wherever the network cuts it and whichever line end it uses", async () => {
    await fc.assert(fc.asyncProperty(fc.array(message, { maxLength: 5 }), fc.constantFrom("\n", "\r\n", "\r"), cuts, fc.boolean(), async (messages, eol, at, closed) => {
      const text = messages.map(({ event, data }) =>
        [...(event === undefined ? [] : [`event: ${event}`]), ...data.map((part) => `data: ${part}`), ""].join(eol) + eol).join("");
      // A server may also stop right after the last line, or right before its line end.
      const sent = closed ? text : text.slice(0, -eol.length * 2);
      const read = await collect(readSse(streamOf(sent, at)));
      expect(read).toEqual(messages.map(({ event, data }): SseMessage => ({ event, data: data.join("\n") })));
    }), { numRuns: 500 });
  });
});

describe("inline reasoning", () => {
  const prose = fc.string({ unit: fc.constantFrom("a", "<", ">", "think", "<think>", "</think>", " ", "\n", "好"), maxLength: 14 });
  const split = (text: string, at: readonly number[]) => {
    const splitter = createThinkSplitter();
    const points = [0, ...[...at].map((cut) => cut % (text.length + 1)).sort((a, b) => a - b), text.length];
    const out = { reasoning: "", text: "" };
    for (let index = 1; index < points.length; index++) {
      const part = splitter(text.slice(points[index - 1], points[index]));
      out.reasoning += part.reasoning;
      out.text += part.text;
    }
    const rest = splitter(null);
    return { reasoning: out.reasoning + rest.reasoning, text: out.text + rest.text };
  };

  it("does not depend on how the reply is cut into chunks", async () => {
    await fc.assert(fc.property(prose, prose, fc.boolean(), cuts, (thought, answer, thinks, at) => {
      const reply = thinks ? `<think>${thought}</think>${answer}` : answer;
      expect(split(reply, at)).toEqual(split(reply, []));
    }), { numRuns: 2000 });
  });

  it("loses nothing but the tags and the space around them", async () => {
    await fc.assert(fc.property(prose, cuts, (reply, at) => {
      const { reasoning, text } = split(reply, at);
      const body = reply.trimStart();
      if (!body) expect([reasoning, text]).toEqual(["", ""]);
      else if (!body.startsWith("<think>")) expect([reasoning, text]).toEqual(["", reply]);
      else {
        const [thought, ...rest] = body.slice(7).split("</think>");
        expect([reasoning, text]).toEqual([thought, rest.join("</think>").trimStart()]);
      }
    }), { numRuns: 5000 });
  });

  it("delivers a whole reply that is only the start of a tag", async () => {
    for (const reply of ["<", "<th", "<think", "a <"]) {
      const body = `data: ${JSON.stringify({ choices: [{ delta: { content: reply } }] })}\n\ndata: [DONE]\n\n`;
      const events = await collect(parseChatCompletions(streamOf(body, [])));
      expect(events.flatMap((event) => (event.type === "text" ? [event.delta] : [])).join("")).toBe(reply);
    }
  });
});

describe("secrets and limits", () => {
  const secret = fc.string({ unit: fc.constantFrom(..."abcXYZ0123456789-_.+/="), minLength: 6, maxLength: 60 });

  it("never repeats a secret in a provider's error text", async () => {
    await fc.assert(fc.property(fc.string(), secret, fc.string(), (before, key, after) => {
      expect(redactSecrets(`${before}${key}${after}`, [key])).not.toContain(key);
      expect(redactSecrets(`${before} Bearer ${key}`)).not.toContain(`Bearer ${key}`);
    }), { numRuns: 1000 });
  });

  it("accepts an endpoint once and leaves it alone after", async () => {
    await fc.assert(fc.property(fc.webUrl({ withQueryParameters: true, withFragments: true }), (url) => {
      const base = normalizeBaseUrl(url);
      expect(normalizeBaseUrl(base)).toBe(base);
      expect(base).not.toMatch(/[?#]|\/$/);
    }));
  });

  it("sends the newest images up to the limit and drops no message", async () => {
    const part = fc.oneof(fc.record({ type: fc.constant("text" as const), text: fc.string() }), fc.record({ type: fc.constant("image" as const), mediaType: fc.constant("image/png"), data: fc.string() }));
    await fc.assert(fc.property(fc.array(fc.record({ role: fc.constantFrom("user" as const, "assistant" as const), parts: fc.array(part, { maxLength: 6 }) }), { maxLength: 10 }), (messages: WireMessage[]) => {
      const images = (list: WireMessage[]) => list.flatMap(({ parts }) => parts.filter(({ type }) => type === "image"));
      const pruned = pruneImages(messages);
      expect(pruned.map(({ parts }) => parts.length)).toEqual(messages.map(({ parts }) => parts.length));
      expect(images(pruned)).toEqual(images(messages).slice(-limits.imagesSent));
    }));
  });
});

describe("tutor window", () => {
  const side = fc.integer({ min: -5000, max: 5000 });
  it("stays on screen wherever it was dragged", async () => {
    await fc.assert(fc.property(side, side, side, side, fc.integer({ min: 320, max: 4000 }), fc.integer({ min: 300, max: 3000 }), (x, y, width, height, vw, vh) => {
      const rect = clampRect({ x, y, width, height }, { width: vw, height: vh });
      expect(rect.width).toBeGreaterThan(0);
      expect(rect.height).toBeGreaterThan(0);
      expect(rect.x).toBeGreaterThanOrEqual(12);
      expect(rect.y).toBeGreaterThanOrEqual(12);
      expect(rect.x + rect.width).toBeLessThanOrEqual(vw - 12);
      expect(rect.y + rect.height).toBeLessThanOrEqual(vh - 12);
      expect(clampRect(rect, { width: vw, height: vh })).toEqual(rect);
    }), { numRuns: 1000 });
  });

  it("reads any stored text as valid preferences", async () => {
    await fc.assert(fc.property(fc.oneof(fc.string(), fc.json(), fc.dictionary(fc.constantFrom("effort", "mode", "rect", "model", "launcher"), fc.jsonValue()).map((value) => JSON.stringify(value))), (raw) => {
      const prefs = parsePrefs(raw);
      expect(efforts).toContain(prefs.effort);
      expect(["float", "dock"]).toContain(prefs.mode);
      if (prefs.rect) expect(Object.values(prefs.rect).slice(0, 4).every(Number.isFinite) || Number.isFinite(prefs.rect.x)).toBe(true);
    }));
  });
});
