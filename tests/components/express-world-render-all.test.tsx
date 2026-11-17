// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
vi.mock("server-only", () => ({}));
import { AnswerKeyList } from "@/components/express/world/player/AnswerKeyList";
import { WorldStepContent } from "@/components/express/world/player/WorldStepContent";
import { WorldItemRenderer } from "@/components/express/world/player/items/WorldItemRenderer";
import { DevicePronunciationProvider } from "@/components/pronunciation/Pronunciation";
import { createRepository } from "@/lib/corpus/repository";
import { loadCatalog } from "@/lib/express/catalog.server";
import { createExpressService } from "@/lib/express/projection.server";
import type { RegionItem } from "@/lib/express/world/items";
import { scoreItem } from "@/lib/express/world/scoring";
import { buildAnswerKey, formatCorrectAnswer } from "@/lib/express/world/session";
import type { CastMember, RegionResponse } from "@/lib/express/world/types";

const regions: RegionResponse[] = [];

function stubBrowserAPIs() {
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("/hanzi-data/inventory.json")) {
      return new Response(JSON.stringify({ revision: "test-rev", supported: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    return new Response(JSON.stringify({ error: "not mocked" }), { status: 404 });
  }));
  vi.stubGlobal("speechSynthesis", {
    getVoices: () => [{ lang: "zh-CN", localService: true } as SpeechSynthesisVoice],
    speak: vi.fn(),
    cancel: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
  vi.stubGlobal("SpeechSynthesisUtterance", class {
    text: string;
    constructor(text: string) {
      this.text = text;
    }
  });
}

beforeAll(async () => {
  const catalog = await loadCatalog(process.cwd(), process.cwd(), "generated/express-catalog.json");
  const service = await createExpressService({
    catalog,
    curation: async () => ({}),
    repository: (bookId) => createRepository(process.cwd(), catalog.corpus_revision, bookId),
  });
  for (let order = 1; order <= 15; order++) {
    regions.push(await service.region("hsk-1", order));
  }
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("Express world full corpus render test (r01..r15)", () => {
  it("loads all 15 regions with 696 steps and 1,364 pool items", () => {
    expect(regions).toHaveLength(15);
    const totalSteps = regions.reduce(
      (sum, region) => sum + (region.content?.levels.reduce((ls, l) => ls + l.steps.length, 0) ?? 0),
      0,
    );
    const totalItems = regions.reduce((sum, region) => sum + (region.content?.pool.length ?? 0), 0);
    expect(totalSteps).toBe(696);
    expect(totalItems).toBe(1364);
  });

  it("renders every step and every pool item across all 15 regions without throwing and verifies every answer key", () => {
    stubBrowserAPIs();

    for (const regionData of regions) {
      const content = regionData.content!;
      expect(content).not.toBeNull();
      const poolById = new Map<string, RegionItem>(content.pool.map((item) => [item.id, item]));
      const castById = new Map<string, CastMember>(regionData.cast.map((member) => [member.id, member]));

      // 1. Render all level steps (word, dialogue, note, grammar, funFact, practice)
      const allSteps = content.levels.flatMap((level) => level.steps);
      const { unmount: unmountSteps } = render(
        <DevicePronunciationProvider scope={`steps-${regionData.region.id}`}>
          <div>
            {allSteps.map((step) => {
              if (step.kind === "practice") {
                const practiceItem = poolById.get(step.itemId);
                expect(practiceItem, `missing practice item ${step.itemId}`).toBeDefined();
                const expectedAnswer = formatCorrectAnswer(practiceItem!, regionData.words);
                expect(expectedAnswer.trim().length, `empty answer key for ${practiceItem!.id}`).toBeGreaterThan(0);
              }
              return (
                <WorldStepContent
                  key={step.id}
                  step={step}
                  poolById={poolById}
                  words={regionData.words}
                  castById={castById}
                  lessonHref={`/lessons/${regionData.region.lessonNumber}`}
                  practiceResponse={undefined}
                  practiceResult={null}
                  onPracticeChange={() => {}}
                  onPracticeCheck={() => {}}
                  onContinue={() => {}}
                />
              );
            })}
          </div>
        </DevicePronunciationProvider>,
      );
      unmountSteps();

      // 2. Render every pool item in deferred mode (paper runner) + verify full AnswerKeyList
      const { container, unmount: unmountPool } = render(
        <DevicePronunciationProvider scope={`pool-${regionData.region.id}`}>
          <div>
            {content.pool.map((item) => (
              <WorldItemRenderer
                key={item.id}
                item={item}
                words={regionData.words}
                mode="deferred"
                value={undefined}
                onChange={() => {}}
              />
            ))}
            <AnswerKeyList
              entries={buildAnswerKey(
                content.pool,
                {},
                content.pool.map((item) => scoreItem(item, undefined)),
                regionData.words,
              )}
            />
          </div>
        </DevicePronunciationProvider>,
      );
      expect(container.querySelectorAll("[data-answer-item]")).toHaveLength(content.pool.length);
      unmountPool();
    }
  }, 30000);
});
