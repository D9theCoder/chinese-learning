/* eslint-disable @typescript-eslint/no-explicit-any -- fixtures mutate loosely typed authored JSON. */
import { beforeAll, describe, expect, it } from "vitest";
import { loadInputs, validateContent, pinyinSignature, termsOf, toneOf } from "../../scripts/validate-express-content.mjs";

type Inputs = Awaited<ReturnType<typeof loadInputs>>;
type Result = { errors: string[]; warnings: string[]; summary: string };
let base: Inputs;
beforeAll(async () => { base = await loadInputs(process.cwd()); });

const clone = <T,>(value: T): T => structuredClone(value);
function check(change: (inputs: Inputs, region: any) => void): Result {
  const inputs = clone(base);
  inputs.strokeChars = base.strokeChars;
  change(inputs, inputs.regions[0].data);
  return validateContent(inputs);
}
const withText = (text: string) => check((_, region) => { region.levels[0].steps[3].text = text; });

describe("Express content validator", () => {
  it("accepts the authored region content", () => {
    const result = validateContent(base) as Result;
    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([]);
    expect(base.regions.map((region: { file: string }) => region.file)).toContain("content/express/hsk-1/r01.json");
  });

  it("reports a word taught in a later lesson with its location", () => {
    const later = base.vocabulary.find((entry: any) => entry.lesson_id === "dc2-ec1-l02" && /^\p{Script=Han}{2}$/u.test(entry.hanzi));
    const result = withText(`Try ${later.hanzi} today`);
    expect(result.errors.some((error) => error.includes(later.hanzi) && error.includes("after this region") && error.includes("r01.json#hsk-1-r01-s04"))).toBe(true);
  });

  it("reports a later-lesson word once, not once per check", () => {
    const later = base.vocabulary.find((entry: any) => entry.lesson_id === "dc2-ec1-l02" && /^\p{Script=Han}{2}$/u.test(entry.hanzi));
    const result = check((_, region) => {
      const item = region.pool.find((entry: any) => entry.type === "pinyin-choice");
      item.hanzi = later.hanzi;
      item.levels = [1];
    });
    expect(result.errors.filter((error) => error.includes(`"${later.hanzi}"`))).toHaveLength(1);
  });

  it("warns when a word of a later lesson is built from earlier words", () => {
    const result = check((inputs) => {
      inputs.vocabulary.push({ id: "dc2-ec1-l02-v099", hanzi: "你好", pinyin: "nǐhǎo", definitions: { en: "hello" }, group: "main", lesson_id: "dc2-ec1-l02", lesson_number: 2 });
    });
    expect(result.errors).toEqual([]);
    expect(result.warnings.join()).toMatch(/"你好" is a word of dc2-ec1-l02, built here from earlier words/u);
  });

  it("rejects a word that is unknown to every book", () => {
    expect(withText("Try 猫 today").errors.join()).toMatch(/unknown word "猫"/u);
  });

  it("honours the per-region allowlist", () => {
    const result = check((_, region) => { region.levels[0].steps[3].text = "Try 猫 today"; region.allow = ["猫"]; });
    expect(result.errors).toEqual([]);
  });

  it("flags HSK material of another planet", () => {
    const result = check((inputs, region) => {
      inputs.books.push({ id: "fx", chapters: [{ lessonNumber: 1, lessonId: "fx-l01" }] });
      inputs.planets.planets[1] = { ...inputs.planets.planets[1], status: "published", bookIds: ["fx"] };
      inputs.vocabulary.push({ id: "fx-l01-v001", hanzi: "猫", pinyin: "māo", definitions: { en: "cat" }, group: "main", lesson_id: "fx-l01", lesson_number: 1 });
      region.levels[0].steps[3].text = "Try 猫 today";
    });
    expect(result.errors.join()).toMatch(/"猫" is HSK material from planet hsk-2/u);
  });

  it("checks answer keys", () => {
    const find = (region: any, type: string) => region.pool.find((item: any) => item.type === type);
    expect(check((_, r) => { find(r, "meaning-choice").answer = "banana"; }).errors.join()).toMatch(/not one of the options/u);
    expect(check((_, r) => { find(r, "scramble").answer = ["好", "好"]; }).errors.join()).toMatch(/exactly the tiles/u);
    expect(check((_, r) => { find(r, "tone-listen").answerTone = 1; }).errors.join()).toMatch(/tone of/u);
    expect(check((_, r) => { find(r, "pinyin-choice").answer = "nì"; }).errors.join()).toMatch(/does not match/u);
    expect(check((_, r) => { find(r, "pinyin-choice").answer = "ni3"; }).errors.join()).toMatch(/tone marks/u);
    expect(check((_, r) => { const item = find(r, "pinyin-choice"); item.type = "typed-pinyin"; item.answer = "ni3"; }).errors.join()).toMatch(/tone marks/u);
    expect(check((_, r) => { find(r, "fill-blank").sentence = "你好"; }).errors.join()).toMatch(/exactly one blank/u);
    expect(check((_, r) => { find(r, "listen-choose").answer = "好"; }).errors.join()).toMatch(/played|not one of/u);
    expect(check((inputs) => { inputs.strokeChars = new Set(); }).errors.join()).toMatch(/no stroke data/u);
    expect(check((_, r) => { find(r, "handwriting").character = "猫"; }).errors.join()).toMatch(/no stroke data|not in this region/u);
  });

  it("checks cast references and the protagonist", () => {
    expect(check((_, r) => { r.castIds = ["ge-chan"]; }).errors.join()).toMatch(/not in this region's castIds/u);
    expect(check((_, r) => { r.castIds.push("nobody"); }).errors.join()).toMatch(/unknown cast id nobody/u);
    expect(check((inputs) => { inputs.cast.cast[0].protagonist = undefined; }).errors.join()).toMatch(/protagonist/u);
  });

  it("checks the pool, levels and structure", () => {
    expect(check((_, r) => { r.pool = r.pool.filter((item: any) => item.type !== "handwriting" && item.type !== "listen-choose" && item.type !== "tone-listen"); }).errors.join()).toMatch(/handwriting|listening|unknown item/u);
    expect(check((_, r) => { r.pool = r.pool.slice(0, 12); }).errors.join()).toMatch(/boss paper needs 12/u);
    expect(check((_, r) => { r.levels[1].index = 5; }).errors.join()).toMatch(/out of order/u);
    expect(check((_, r) => { r.levels[0].steps[4].itemId = "hsk-1-r01-i40"; }).errors.join()).toMatch(/not tagged for level 1/u);
  });

  it("checks identity against the planet config and the schema", () => {
    expect(check((_, r) => { r.lessonId = "dc2-ec1-l02"; }).errors.join()).toMatch(/does not match the region's lesson/u);
    expect(check((_, r) => { r.id = "hsk-1-r09"; }).errors.join()).toMatch(/r09|item ids start/u);
    expect(check((_, r) => { r.origin = "source"; }).errors.join()).toMatch(/\/origin/u);
    expect(check((inputs) => { inputs.planets.planets[0].bookIds = []; }).errors.join()).toMatch(/lists no books/u);
    expect(check((inputs) => { inputs.planets.planets[1].bookIds = ["dc2-ec1"]; }).errors.join()).toMatch(/must not list books/u);
  });

  it("warns when a main word is not covered", () => {
    const result = check((inputs) => {
      inputs.vocabulary.push({ id: "dc2-ec1-l01-v099", hanzi: "猫", pinyin: "māo", definitions: { en: "cat" }, group: "main", lesson_id: "dc2-ec1-l01", lesson_number: 1 });
    });
    expect(result.errors).toEqual([]);
    expect(result.warnings.join()).toMatch(/main word 猫/u);
  });

  it("compares pinyin by letters and tone marks, and reads tones", () => {
    expect(pinyinSignature("nǐ hǎo")).toBe(pinyinSignature("nǐhǎo"));
    expect(pinyinSignature("nǐ")).not.toBe(pinyinSignature("ní"));
    expect(toneOf("bā")).toBe(1);
    expect(toneOf("ma")).toBe(5);
    expect(termsOf("没(有)")).toEqual(["没", "没有"]);
    expect(termsOf("从……到……")).toEqual(["从", "到"]);
  });

  describe("story beats", () => {
    const story = () => ({
      boss: { name: "The Doorkeeper", taunt: "Nobody passes without a proper greeting." },
      afterWin: "You did it! The gate is open.",
      afterLoss: "Not yet. Let's look at the ones we missed.",
    });
    const withStory = (change: (value: any, region: any) => void, options: { required?: boolean } = {}) =>
      check((inputs, region) => {
        region.story = story();
        change(region.story, region);
        if (options.required) inputs.rules = { ...inputs.rules, storyRequired: true };
      });

    it("accepts a complete story", () => {
      expect(withStory(() => {}).errors).toEqual([]);
    });

    it("requires a story in every region while the rule is on", () => {
      expect(check(() => {}).errors).toEqual([]);
      expect(check((inputs, region) => { delete region.story; inputs.rules = { ...inputs.rules, storyRequired: true }; }).errors.join()).toMatch(/story beats are required/);
      expect(check((inputs, region) => { delete region.story; inputs.rules = { ...inputs.rules, storyRequired: false }; }).errors).toEqual([]);
    });

    it("rejects an incomplete story, a Han boss name and a multi-line taunt", () => {
      expect(withStory((value) => { delete value.afterLoss; }).errors.join()).toMatch(/afterLoss/);
      expect(withStory((value) => { delete value.boss.taunt; }).errors.join()).toMatch(/taunt/);
      expect(withStory((value) => { value.boss.name = "门卫"; }).errors.join()).toMatch(/pattern/);
      expect(withStory((value) => { value.boss.taunt = "One.\nTwo."; }).errors.join()).toMatch(/pattern/);
    });

    it("scope-checks Han text in the story lines like every other string", () => {
      const later = base.vocabulary.find((entry: any) => entry.lesson_id === "dc2-ec1-l02" && /^\p{Script=Han}{2}$/u.test(entry.hanzi));
      const result = withStory((value) => { value.afterWin = `Now say ${later.hanzi}!`; });
      expect(result.errors.some((error) => error.includes(later.hanzi) && error.includes("after this region") && error.includes("story.afterWin"))).toBe(true);
      expect(withStory((value) => { value.afterWin = "Say 你好 to the gate!"; }).errors).toEqual([]);
    });

    it("keeps the arrival scene to the first region, with speakers from the region's cast", () => {
      const arrival = (speaker: string) => [1, 2, 3].map((n) => ({ speaker, text: `Line ${n}.` }));
      expect(withStory((value) => { value.arrival = arrival("ge-chan"); }).errors).toEqual([]);
      expect(withStory((value) => { value.arrival = arrival("nobody"); }).errors.join()).toMatch(/speaker nobody is not in this region's castIds/);
      const second = check((inputs) => {
        inputs.regions[1].data.story = { ...story(), arrival: arrival("ge-chan") };
      });
      expect(second.errors.join()).toMatch(/arrival scene belongs to the planet's first region/);
      expect(withStory((value) => { value.arrival = arrival("ge-chan").slice(0, 2); }).errors.join()).toMatch(/arrival/);
    });
  });
});
