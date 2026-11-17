import { readFile, mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { compile } from "json-schema-to-typescript";
import Ajv from "ajv";
import standaloneCode from "ajv/dist/standalone/index.js";

const root = resolve(process.env.CHINESE_CORPUS_ROOT || ".");
await mkdir("lib/corpus", { recursive: true });
const manifest = JSON.parse(
  await readFile(resolve(root, "manifest.json"), "utf8"),
);
await writeFile(
  "lib/corpus/version.generated.ts",
  `/* Generated from canonical manifest. */\nexport const SUPPORTED_SCHEMA_VERSION = ${JSON.stringify(manifest.schema_version)};\n`,
);
for (const name of ["manifest", "book", "lesson", "appendix"]) {
  const schema = JSON.parse(
    await readFile(resolve(root, `schemas/${name}.schema.json`), "utf8"),
  );
  const output = await compile(schema, schema.title, {
    unknownAny: true,
    bannerComment:
      "/* Generated from canonical JSON Schemas. Run npm run corpus:types. */",
  });
  await writeFile(`lib/corpus/${name}.generated.ts`, output);
}
// Express world schemas live in the app repository, not in the corpus root.
await mkdir("lib/express/world", { recursive: true });
for (const [schemaName, output] of [
  ["express-planets", "planets"],
  ["express-region", "region"],
  ["express-cast", "cast"],
]) {
  const schema = JSON.parse(await readFile(`schemas/${schemaName}.schema.json`, "utf8"));
  await writeFile(
    `lib/express/world/${output}.generated.ts`,
    await compile(schema, schema.title, {
      unknownAny: true,
      bannerComment: "/* Generated from the Express JSON Schemas. Run npm run corpus:types. */",
    }),
  );
}
const ajv = new Ajv({
  strict: false,
  allErrors: true,
  code: { source: true, esm: true },
});
for (const name of ["lesson", "appendix"]) {
  ajv.addSchema(
    JSON.parse(
      await readFile(resolve(root, `schemas/${name}.schema.json`), "utf8"),
    ),
    name,
  );
}
await writeFile(
  "lib/corpus/validation.generated.js",
  standaloneCode(ajv, {
    validateLesson: "lesson",
    validateAppendix: "appendix",
  }),
);
await writeFile(
  "lib/corpus/validation.generated.d.ts",
  `import type { LessonCorpus } from './lesson.generated';\nimport type { AppendixRecord } from './appendix.generated';\nexport declare function validateLesson(data: unknown): data is LessonCorpus;\nexport declare function validateAppendix(data: unknown): data is AppendixRecord;\n`,
);
