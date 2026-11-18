import Ajv from "ajv";
import { parse } from "yaml";
import schema from "@/schemas/app-config.schema.json";

export type ExpressVersion = "world" | "legacy";

export type AppConfig = {
  express: { version: ExpressVersion };
};

export const APP_CONFIG_FILE = "config.yaml";

const validate = new Ajv({ allErrors: true }).compile<AppConfig>(schema);

/** Parses and validates the text of `config.yaml`. Throws with every problem
 * listed, so a typo never falls back silently to another Express version. */
export function parseAppConfig(text: string): AppConfig {
  let value: unknown;
  try {
    value = parse(text);
  } catch (error) {
    throw new Error(`${APP_CONFIG_FILE} is not valid YAML: ${(error as Error).message}`);
  }
  if (!validate(value)) {
    const problems = (validate.errors ?? [])
      .map((error) => `${error.instancePath || "/"} ${error.message ?? "is invalid"}${
        error.params && "allowedValues" in error.params
          ? ` (${(error.params.allowedValues as unknown[]).join(", ")})`
          : ""
      }`)
      .join("; ");
    throw new Error(`${APP_CONFIG_FILE} is invalid: ${problems}`);
  }
  return value;
}
