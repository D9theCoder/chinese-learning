#!/usr/bin/env node
// Validates config.yaml against schemas/app-config.schema.json (run by `npm run build`).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import Ajv from "ajv";
import { parse } from "yaml";

const root = resolve(import.meta.dirname, "..");
const schema = JSON.parse(readFileSync(resolve(root, "schemas/app-config.schema.json"), "utf8"));
let config;
try {
  config = parse(readFileSync(resolve(root, "config.yaml"), "utf8"));
} catch (error) {
  console.error(`config.yaml: ${error.message}`);
  process.exit(1);
}
const validate = new Ajv({ allErrors: true }).compile(schema);
if (!validate(config)) {
  for (const error of validate.errors ?? []) {
    const allowed = error.params?.allowedValues ? ` (${error.params.allowedValues.join(", ")})` : "";
    console.error(`config.yaml ${error.instancePath || "/"} ${error.message}${allowed}`);
  }
  process.exit(1);
}
console.log(`config.yaml OK (express.version: ${config.express.version})`);
