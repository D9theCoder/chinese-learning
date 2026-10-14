import Ajv from "ajv";
import type { ErrorObject } from "ajv";

export class InvalidCorpusError extends Error {
  constructor(
    public readonly path: string,
    public readonly issues: ErrorObject[] | null | undefined,
  ) {
    super(`Corpus document failed validation: ${path}`);
    this.name = "InvalidCorpusError";
  }
}

export function createValidator(schemas: Record<string, object>) {
  const ajv = new Ajv({ allErrors: true, strict: false });
  for (const schema of Object.values(schemas)) ajv.addSchema(schema);
  return <T>(name: string, data: unknown, path: string): T => {
    const validate = ajv.getSchema(
      `https://corpus.chinese-learning.org/schemas/${name}.schema.json`,
    );
    if (!validate) throw new Error(`Missing canonical schema: ${name}`);
    if (!validate(data)) throw new InvalidCorpusError(path, validate.errors);
    return data as T;
  };
}
