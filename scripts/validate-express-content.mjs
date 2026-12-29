// Validates the authored Express world content (content/express/**), the
// planet config and the cast. Run by `bun run corpus:check` and `bun run build`.
//
// `validateContent(inputs)` is pure so tests can feed it fixtures; `loadInputs`
// reads the real files. Vocabulary scope (D6) is enforced by segmenting every
// Han string in a region against the book vocabulary of this region's lesson
// and earlier lessons of the same planet.
import { readFile, readdir, access } from "node:fs/promises";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";
import Ajv from "ajv";
import { regionNodes, assessmentLevels, deriveRegions } from "../lib/express/world/planets.ts";

const HAN = /\p{Script=Han}+/gu;
const hasHan = /\p{Script=Han}/u;
const MARKS = { "̄": 1, "́": 2, "̌": 3, "̀": 4 };

/** Letters plus tone marks by position: equal for equal marked pinyin, ignoring spacing. */
export function pinyinSignature(value) {
  const letters = [];
  const marks = [];
  for (const character of value.normalize("NFD").toLowerCase()) {
    if (MARKS[character]) marks.push(`${letters.length}:${MARKS[character]}`);
    else if (character === "̈") letters.push("̈");
    else if (/[a-z]/u.test(character)) letters.push(character);
  }
  return `${letters.join("")}|${marks.join(",")}`;
}
/** Tone of a one-syllable pinyin string: 1 to 4, or 5 when unmarked. */
export function toneOf(pinyin) {
  for (const character of pinyin.normalize("NFD")) if (MARKS[character]) return MARKS[character];
  return 5;
}

/** Plain terms a vocabulary headword contributes: patterns split at …… and /,
 * and an optional (x) is both included and omitted. */
export function termsOf(hanzi) {
  const out = new Set();
  for (const part of hanzi.split(/……|…|\/|／/u)) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const optional = /\(([^)]+)\)/u.exec(trimmed);
    const variants = optional
      ? [trimmed.replace(/\([^)]*\)/gu, ""), trimmed.replace(/[()]/gu, "")]
      : [trimmed];
    for (const variant of variants) if (/^\p{Script=Han}+$/u.test(variant)) out.add(variant);
  }
  return [...out];
}

function lessonBookId(lessonId) {
  const match = /^(.*)-l\d{2}$/u.exec(lessonId);
  return match ? match[1] : lessonId;
}

function* strings(value, path = "") {
  if (typeof value === "string") yield [path, value];
  else if (Array.isArray(value)) for (const [index, child] of value.entries()) yield* strings(child, `${path}[${index}]`);
  else if (value && typeof value === "object") for (const [key, child] of Object.entries(value)) yield* strings(child, path ? `${path}.${key}` : key);
}

function compileSchemas(schemas) {
  const ajv = new Ajv({ strict: false, allErrors: true });
  return Object.fromEntries(Object.entries(schemas).map(([name, schema]) => [name, ajv.compile(schema)]));
}
const ajvMessage = (errors) => (errors ?? []).slice(0, 4).map((error) => `${error.instancePath || "/"} ${error.message}`).join("; ");

/**
 * @param inputs {{
 *   schemas: {planets: object, region: object, cast: object},
 *   planets: {planets: object[]}, cast: object, regions: {file: string, data: any}[],
 *   books: {id: string, chapters: {lessonNumber: number, lessonId: string}[]}[],
 *   vocabulary: object[], grammar: object[], strokeChars: Set<string>, rules: object,
 * }}
 */
export function validateContent(inputs) {
  const errors = [];
  const warnings = [];
  const validate = compileSchemas(inputs.schemas);
  const { rules } = inputs;

  // 1. Planet config and cast schemas.
  if (!validate.planets(inputs.planets)) {
    errors.push(`planets.json: ${ajvMessage(validate.planets.errors)}`);
    return { errors, warnings, summary: "planet config is invalid" };
  }
  const planets = inputs.planets.planets;
  const planetIds = new Set();
  const mountedBooks = new Set(inputs.books.map((book) => book.id));
  for (const planet of planets) {
    if (planetIds.has(planet.id)) errors.push(`planets.json: duplicate planet ${planet.id}`);
    planetIds.add(planet.id);
    if (planet.id !== `hsk-${planet.hskLevel}`) errors.push(`planets.json: ${planet.id} does not match hskLevel ${planet.hskLevel}`);
    for (const bookId of planet.bookIds) if (!mountedBooks.has(bookId)) errors.push(`planets.json: ${planet.id} references unmounted book ${bookId}`);
    if (planet.status !== "published" && planet.bookIds.length) errors.push(`planets.json: ${planet.status} planet ${planet.id} must not list books`);
    if (planet.status === "published" && !planet.bookIds.length) errors.push(`planets.json: published planet ${planet.id} lists no books`);
  }

  if (errors.length) return { errors, warnings, summary: "planet config is invalid" };

  // Which planet owns which book and lesson, and each lesson's region order.
  const planetOfBook = new Map();
  const regionsByPlanet = new Map();
  for (const planet of planets) {
    for (const bookId of planet.bookIds) planetOfBook.set(bookId, planet.id);
    regionsByPlanet.set(planet.id, deriveRegions(planet, inputs.books));
  }

  let cast = null;
  if (inputs.cast === null) {
    if (inputs.regions.length) errors.push("content/express/cast.json is missing");
  } else if (!validate.cast(inputs.cast)) errors.push(`cast.json: ${ajvMessage(validate.cast.errors)}`);
  else {
    cast = new Map();
    for (const member of inputs.cast.cast) {
      if (cast.has(member.id)) errors.push(`cast.json: duplicate cast id ${member.id}`);
      cast.set(member.id, member);
    }
    if (inputs.cast.cast.filter((member) => member.protagonist).length !== 1) errors.push("cast.json: exactly one protagonist (Ge-chan) is required");
    if (new Set(inputs.cast.cast.map((member) => member.hanzi)).size !== inputs.cast.cast.length) errors.push("cast.json: duplicate Hanzi name");
  }

  // Vocabulary lookups.
  const entriesById = new Map(inputs.vocabulary.map((entry) => [entry.id, entry]));
  const entriesByTerm = new Map();
  for (const entry of inputs.vocabulary) {
    // A textbook on no planet is only read; its later words say nothing about this course.
    if (!planetOfBook.has(lessonBookId(entry.lesson_id))) continue;
    for (const term of termsOf(entry.hanzi)) {
      if (!entriesByTerm.has(term)) entriesByTerm.set(term, []);
      entriesByTerm.get(term).push(entry);
    }
  }
  const grammarById = new Map(inputs.grammar.map((entry) => [entry.id, entry]));
  const seenRegions = new Set();
  let itemTotal = 0;

  for (const { file, data } of inputs.regions) {
    const where = (extra) => `${file}${extra ? `#${extra}` : ""}`;
    const fail = (extra, message) => errors.push(`${where(extra)}: ${message}`);
    const warn = (extra, message) => warnings.push(`${where(extra)}: ${message}`);
    if (!validate.region(data)) { fail("", ajvMessage(validate.region.errors)); continue; }

    // Identity: the file must be the region the planet derives for it.
    const planet = planets.find((entry) => entry.id === data.planetId);
    if (!planet) { fail("", `unknown planet ${data.planetId}`); continue; }
    if (planet.status !== "published") { fail("", `planet ${planet.id} is ${planet.status} and cannot have content`); continue; }
    const region = regionsByPlanet.get(planet.id)?.find((entry) => entry.id === data.id);
    if (!region) { fail("", `no region ${data.id} on planet ${planet.id}`); continue; }
    if (region.lessonId !== data.lessonId) fail("", `lessonId ${data.lessonId} does not match the region's lesson ${region.lessonId}`);
    const expectedFile = `${planet.id}/r${String(region.order).padStart(2, "0")}.json`;
    if (!file.endsWith(expectedFile)) fail("", `region file should be ${expectedFile}`);
    if (seenRegions.has(data.id)) fail("", "duplicate region file");
    seenRegions.add(data.id);

    const planetLessons = new Map(regionsByPlanet.get(planet.id).map((entry) => [entry.lessonId, entry.order]));
    const inScope = (entry) => (planetLessons.get(entry.lesson_id) ?? Infinity) <= region.order;
    const planetOf = (entry) => planetOfBook.get(lessonBookId(entry.lesson_id));

    // 7. Cast references resolve.
    for (const id of data.castIds) if (cast && !cast.has(id)) fail("", `unknown cast id ${id}`);
    const castIds = new Set(data.castIds);

    // Shape: levels, items, steps.
    data.levels.forEach((level, position) => {
      if (level.index !== position + 1) fail(`level-${position + 1}`, `level index ${level.index} is out of order`);
    });
    const levelCount = data.levels.length;
    if (levelCount < rules.levelsPerRegion.min || levelCount > rules.levelsPerRegion.max) fail("", `a region has ${rules.levelsPerRegion.min} to ${rules.levelsPerRegion.max} levels`);
    const items = new Map();
    for (const item of data.pool) {
      if (!item.id.startsWith(`${data.id}-`)) fail(item.id, `item ids start with ${data.id}-`);
      if (items.has(item.id)) fail(item.id, "duplicate item id");
      items.set(item.id, item);
      for (const level of item.levels) if (level > levelCount) fail(item.id, `tagged for level ${level}, which does not exist`);
    }
    itemTotal += data.pool.length;
    const stepIds = new Set();

    // 5. Node structure (derived from the level count, verified here).
    const nodes = regionNodes(data.id, levelCount);
    if (nodes.filter((node) => node.kind === "boss").length !== 1 || nodes.at(-1).kind !== "boss") fail("", "a region needs exactly one boss, last");
    nodes.forEach((node, position) => {
      if (node.kind !== "assessment") return;
      const before = nodes.slice(0, position).filter((entry) => entry.kind === "level").length;
      if (before !== node.afterLevel || node.afterLevel % 3 !== 0) fail(node.id, "an assessment follows every third level");
    });

    // Story beats (spec section 8). Their Han text is scope-checked below with every other string.
    // `rules.storyRequired` flips on once every region is authored; until then a region may have none yet.
    if (!data.story) {
      if (rules.storyRequired) fail("", "story beats are required (boss name and taunt, line after the boss falls, line after it survives)");
    } else if (data.story.arrival) {
      if (region.order !== 1) fail("story.arrival", "the arrival scene belongs to the planet's first region");
      for (const [index, line] of data.story.arrival.entries()) {
        if (!data.castIds.includes(line.speaker)) fail(`story.arrival[${index}]`, `speaker ${line.speaker} is not in this region's castIds`);
      }
    }

    // 2. Vocabulary scope and 3. planet crossing, by segmenting Han text.
    const inScopeTerms = new Map();
    const outScopeTerms = new Map();
    for (const [term, entries] of entriesByTerm) {
      const near = entries.filter(inScope);
      if (near.length) inScopeTerms.set(term, near);
      else outScopeTerms.set(term, entries);
    }
    for (const member of cast?.values() ?? []) if (castIds.has(member.id)) inScopeTerms.set(member.hanzi, [{ cast: true, pinyin: member.pinyin, id: member.id }]);
    for (const word of data.allow ?? []) inScopeTerms.set(word, [{ allowlist: true, id: `allow:${word}` }]);
    const inScopeText = [...inScopeTerms.keys()].join("");
    const longest = Math.max(1, ...[...inScopeTerms.keys(), ...outScopeTerms.keys()].map((term) => term.length));
    const covered = new Set();

    /** Splits a Han run into tokens; reports scope problems for `label`. */
    function segment(run, label, quiet = false) {
      const tokens = [];
      let position = 0;
      let strayRun = [];
      const flushStray = () => {
        if (quiet) { strayRun = []; return; }
        if (strayRun.length > 1) fail(label, `unknown word "${strayRun.join("")}": its characters occur only inside other words`);
        else if (strayRun.length === 1) warn(label, `character "${strayRun[0]}" occurs only inside a longer word`);
        strayRun = [];
      };
      while (position < run.length) {
        let hit = null;
        for (let length = Math.min(longest, run.length - position); length >= 1 && !hit; length--) {
          const term = run.slice(position, position + length);
          if (inScopeTerms.has(term)) hit = { term, entries: inScopeTerms.get(term) };
        }
        if (hit) {
          flushStray();
          if (!quiet) {
            for (let length = Math.min(longest, run.length - position); length > hit.term.length; length--) {
              const term = run.slice(position, position + length);
              if (outScopeTerms.has(term)) { warn(label, `"${term}" is a word of ${outScopeTerms.get(term)[0].lesson_id}, built here from earlier words`); break; }
            }
          }
          tokens.push(hit);
          for (const entry of hit.entries) covered.add(entry.id);
          position += hit.term.length;
          continue;
        }
        let outside = null;
        for (let length = Math.min(longest, run.length - position); length >= 1 && !outside; length--) {
          const term = run.slice(position, position + length);
          if (outScopeTerms.has(term)) outside = { term, entries: outScopeTerms.get(term) };
        }
        if (outside) {
          flushStray();
          if (quiet) { position += outside.term.length; continue; }
          const entry = outside.entries[0];
          const owner = planetOf(entry);
          if (owner && owner !== planet.id) fail(label, `"${outside.term}" is HSK material from planet ${owner} (${entry.lesson_id}); an ${planet.id} region cannot use it`);
          else fail(label, `"${outside.term}" is taught in ${entry.lesson_id}, after this region's lesson ${region.lessonId}`);
          position += outside.term.length;
          continue;
        }
        const character = run[position];
        if (inScopeText.includes(character)) strayRun.push(character);
        else if (quiet) flushStray();
        else { flushStray(); fail(label, `unknown word "${character}": not in this region's vocabulary or an earlier lesson of the planet`); }
        position += 1;
      }
      flushStray();
      return tokens;
    }

    const pinyinOfText = (text) => {
      const parts = [];
      for (const run of text.match(HAN) ?? []) {
        const tokens = segment(run, "pinyin-check", true);
        for (const token of tokens) {
          const entry = token.entries[0];
          if (!entry.pinyin) return null;
          parts.push(entry.pinyin);
        }
      }
      return parts.length ? parts.join("") : null;
    };
    // Scope-check every Han string except those verified through their own field (avoid duplicate reports).
    const scanned = new Set();
    for (const [path, text] of strings(data)) {
      if (!hasHan.test(text)) continue;
      const owner = /^(levels\[(\d+)\]\.steps\[(\d+)\]|pool\[(\d+)\])/u.exec(path);
      const label = owner?.[2] !== undefined
        ? data.levels[Number(owner[2])].steps[Number(owner[3])].id
        : owner?.[4] !== undefined ? data.pool[Number(owner[4])].id : path || "region";
      for (const run of text.match(HAN) ?? []) {
        const key = `${label}|${run}`;
        if (scanned.has(key)) continue;
        scanned.add(key);
        segment(run, label);
      }
    }

    function word(id, label) {
      const entry = entriesById.get(id);
      if (!entry) { fail(label, `unknown vocabulary id ${id}`); return null; }
      if (!inScope(entry)) {
        const owner = planetOf(entry);
        fail(label, owner && owner !== planet.id
          ? `${id} belongs to planet ${owner}; an ${planet.id} region cannot use it`
          : `${id} is taught in ${entry.lesson_id}, after this region's lesson ${region.lessonId}`);
        return null;
      }
      covered.add(entry.id);
      return entry;
    }
    const requireIn = (label, options, answer) => {
      if (!options.includes(answer)) fail(label, `answer "${answer}" is not one of the options`);
    };

    // 4. Answer keys.
    for (const item of data.pool) {
      const label = item.id;
      switch (item.type) {
        case "listen-choose": {
          requireIn(label, item.options, item.answer);
          if (item.mode === "hanzi") {
            if (item.answer !== item.hanzi) fail(label, "a Hanzi listening answer must be the word that is played");
          } else {
            const expected = pinyinOfText(item.hanzi);
            if (expected && pinyinSignature(item.answer) !== pinyinSignature(expected)) fail(label, `pinyin answer "${item.answer}" does not match the played word (${expected})`);
            if (!expected) warn(label, "cannot verify the pinyin answer");
          }
          break;
        }
        case "tone-listen": {
          const single = (entriesByTerm.get(item.hanzi) ?? []).find((entry) => inScope(entry) && entry.hanzi === item.hanzi && entry.pinyin);
          if (!single) fail(label, `"${item.hanzi}" is not a one-character word of this region, so its tone cannot be verified`);
          else if (toneOf(single.pinyin) !== item.answerTone) fail(label, `tone of ${item.hanzi} is ${toneOf(single.pinyin)}, not ${item.answerTone}`);
          break;
        }
        case "meaning-choice": {
          const entry = word(item.wordId, label);
          requireIn(label, item.options, item.answer);
          if (entry && item.answer !== entry.definitions?.en) fail(label, `answer must be the book's meaning "${entry.definitions?.en}"`);
          break;
        }
        case "reverse-choice": {
          const entry = word(item.wordId, label);
          requireIn(label, item.options, item.answer);
          if (entry && item.answer !== entry.hanzi) fail(label, `answer must be ${entry.hanzi}`);
          break;
        }
        case "match-pairs": {
          const entries = item.wordIds.map((id) => word(id, label)).filter(Boolean);
          if (new Set(entries.map((entry) => entry.hanzi)).size !== entries.length || new Set(entries.map((entry) => entry.definitions?.en)).size !== entries.length)
            fail(label, "pairs must have distinct Hanzi and distinct meanings");
          break;
        }
        case "scramble": {
          const sorted = (list) => [...list].sort().join("|");
          if (sorted(item.tiles) !== sorted(item.answer)) fail(label, "the answer must use exactly the tiles");
          if (new Set(item.tiles).size !== item.tiles.length) fail(label, "tiles must be distinct so the order has one answer");
          break;
        }
        case "fill-blank": {
          if ((item.sentence.match(/＿/gu) ?? []).length !== 1) fail(label, "the sentence needs exactly one blank (＿)");
          requireIn(label, item.options, item.answer);
          break;
        }
        case "pinyin-choice":
        case "typed-pinyin": {
          if (/\d/u.test(item.answer)) fail(label, "write the answer with tone marks");
          const expected = pinyinOfText(item.hanzi);
          if (expected && pinyinSignature(item.answer) !== pinyinSignature(expected)) fail(label, `answer "${item.answer}" does not match ${item.hanzi} (${expected})`);
          if (!expected) warn(label, "cannot verify the pinyin answer");
          break;
        }
        case "handwriting": {
          if (!inputs.strokeChars.has(item.character)) fail(label, `no stroke data for ${item.character}`);
          if (!inScopeText.includes(item.character)) fail(label, `${item.character} is not in this region's vocabulary`);
          break;
        }
      }
    }

    // Steps.
    const used = new Set();
    for (const level of data.levels) {
      const lessonText = [];
      for (const step of level.steps) {
        if (stepIds.has(step.id)) fail(step.id, "duplicate step id");
        stepIds.add(step.id);
        if (step.kind === "word") word(step.wordId, step.id);
        if (step.kind === "grammar") {
          const point = grammarById.get(step.pointId);
          if (!point) fail(step.id, `unknown grammar point ${step.pointId}`);
          else if (point.lesson_id !== region.lessonId && (planetLessons.get(point.lesson_id) ?? Infinity) > region.order) fail(step.id, `grammar point ${step.pointId} belongs to a later lesson`);
          else lessonText.push(step.pointId);
        }
        if (step.kind === "dialogue") for (const line of step.lines) if (!castIds.has(line.castId)) fail(step.id, `cast id ${line.castId} is not in this region's castIds`);
        if ((step.kind === "note" || step.kind === "funFact") && step.castId && !castIds.has(step.castId)) fail(step.id, `cast id ${step.castId} is not in this region's castIds`);
        if (step.kind === "practice") {
          const item = items.get(step.itemId);
          if (!item) fail(step.id, `unknown item ${step.itemId}`);
          else {
            used.add(item.id);
            if (!item.levels.includes(level.index)) fail(step.id, `item ${item.id} is not tagged for level ${level.index}`);
          }
        }
      }
      if (!level.steps.some((step) => step.kind === "practice")) fail(`level-${level.index}`, "a level needs at least one practice step");
    }

    // Pool sufficiency: boss paper, listening and handwriting minimums, assessment windows.
    const isListening = (item) => item.type === "listen-choose" || item.type === "tone-listen";
    if (data.pool.length <= rules.bossPaperSize) fail("", `the pool has ${data.pool.length} items; a boss paper needs ${rules.bossPaperSize}, so author more to allow a fresh paper on retry`);
    if (data.pool.filter((item) => item.type === "handwriting").length < rules.bossMinHandwriting) fail("", `the boss needs at least ${rules.bossMinHandwriting} handwriting item`);
    if (data.pool.filter(isListening).length < rules.bossMinListening) fail("", `the boss needs at least ${rules.bossMinListening} listening items`);
    for (const node of nodes) {
      if (node.kind !== "assessment") continue;
      const window = new Set(assessmentLevels(node.afterLevel));
      const count = data.pool.filter((item) => item.levels.some((level) => window.has(level))).length;
      if (count < rules.assessmentPaperSize) fail(node.id, `only ${count} items tagged for levels ${[...window].join(", ")}; an assessment paper needs ${rules.assessmentPaperSize}`);
    }

    // 6. Coverage (a warning while authoring is in progress): every main word and grammar point.
    for (const entry of inputs.vocabulary) {
      if (entry.lesson_id === region.lessonId && entry.group === "main" && !covered.has(entry.id) && !data.levels.some((level) => level.steps.some((step) => step.kind === "word" && step.wordId === entry.id)))
        warn("", `main word ${entry.hanzi} (${entry.id}) is not covered by any level or item`);
    }
    for (const point of inputs.grammar) {
      if (point.lesson_id === region.lessonId && !data.levels.some((level) => level.steps.some((step) => step.kind === "grammar" && step.pointId === point.id)))
        warn("", `grammar point ${point.id} is not taught in any level`);
    }
  }

  const written = [...regionsByPlanet.values()].flat().length;
  return {
    errors, warnings,
    summary: `${inputs.regions.length} region file(s) of ${written} derived region(s), ${itemTotal} items`,
  };
}

/** Reads the real planet config, cast, region files, schemas and indexes. */
export async function loadInputs(root = process.cwd(), corpusRoot = process.env.CHINESE_CORPUS_ROOT ? resolve(process.env.CHINESE_CORPUS_ROOT) : root) {
  const json = async (path, base = root) => JSON.parse(await readFile(resolve(base, path), "utf8"));
  const exists = (path) => access(resolve(root, path)).then(() => true, () => false);
  const catalog = await json(process.env.CHINESE_EXPRESS_CATALOG || "generated/express-catalog.json");
  const regions = [];
  const contentRoot = resolve(root, "content/express");
  if (await exists("content/express")) {
    for (const entry of await readdir(contentRoot, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      for (const file of (await readdir(join(contentRoot, entry.name))).sort()) {
        if (!file.endsWith(".json")) continue;
        const path = `content/express/${entry.name}/${file}`;
        try { regions.push({ file: path, data: await json(path) }); }
        catch (error) { regions.push({ file: path, data: null, parseError: String(error) }); }
      }
    }
  }
  const strokeChars = new Set();
  for (const file of await readdir(resolve(root, "public/hanzi-data"))) if (file.endsWith(".json") && file !== "inventory.json") strokeChars.add(file.slice(0, -5));
  return {
    schemas: {
      planets: await json("schemas/express-planets.schema.json"),
      region: await json("schemas/express-region.schema.json"),
      cast: await json("schemas/express-cast.schema.json"),
    },
    planets: await json("lib/express/world/planets.json"),
    cast: await exists("content/express/cast.json") ? await json("content/express/cast.json") : null,
    regions: regions.filter((region) => region.data),
    parseErrors: regions.filter((region) => !region.data),
    books: catalog.books,
    vocabulary: (await json("generated/vocabulary-index.json", corpusRoot)).entries,
    grammar: (await json("generated/grammar-index.json", corpusRoot)).entries,
    strokeChars,
    rules: await json("lib/express/world/rules.json"),
  };
}

export async function main(root = process.cwd()) {
  const inputs = await loadInputs(root);
  const result = validateContent(inputs);
  for (const failure of inputs.parseErrors) result.errors.push(`${failure.file}: not valid JSON (${failure.parseError})`);
  for (const warning of result.warnings) console.warn(`warning: ${warning}`);
  for (const error of result.errors) console.error(`error: ${error}`);
  console.log(`Express content: ${result.summary}; ${result.errors.length} error(s), ${result.warnings.length} warning(s).`);
  if (result.errors.length) process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main(resolve(process.env.EXPRESS_CONTENT_ROOT || "."));
