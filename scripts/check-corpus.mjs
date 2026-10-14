import { mkdtemp, cp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { spawnSync } from "node:child_process";

// The supplied Python tools write their outputs. Run them on a temporary copy
// to preserve the original validation report and canonical generated indexes.
const root = resolve(process.env.CHINESE_CORPUS_ROOT || ".");
const audit = await mkdtemp(join(tmpdir(), "chinese-corpus-check-"));
try {
  for (const name of [
    "manifest.json",
    "books",
    "schemas",
    "scripts",
    "reports",
    "generated",
  ]) {
    await cp(join(root, name), join(audit, name), { recursive: true });
  }
  for (const script of ["build_indexes.py", "validate_corpus.py"]) {
    const result = spawnSync(
      "python3",
      [join(audit, "scripts", script), audit],
      { encoding: "utf8" },
    );
    process.stdout.write(result.stdout || "");
    process.stderr.write(result.stderr || "");
    if (result.status !== 0)
      throw new Error(`${script} failed. Install Python jsonschema if needed.`);
  }
  for (const name of ["vocabulary", "grammar", "sentence"]) {
    const file = `generated/${name}-index.json`;
    const before = JSON.parse(await readFile(join(root, file), "utf8"));
    const after = JSON.parse(await readFile(join(audit, file), "utf8"));
    if (JSON.stringify(before) !== JSON.stringify(after))
      throw new Error(
        `${file} differs from rebuilt index. Review in the corpus workflow.`,
      );
    console.log(`${name}: ${after.entries.length} records; rebuild matches.`);
  }
  const report = JSON.parse(
    await readFile(join(audit, "reports/validation-report.json"), "utf8"),
  );
  console.log(JSON.stringify(report.summary, null, 2));
} finally {
  await rm(audit, { recursive: true, force: true });
}
