import "server-only";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { APP_CONFIG_FILE, parseAppConfig, type AppConfig } from "./app-config";

let cached: Promise<AppConfig> | null = null;

/** The validated `config.yaml`, read once per server process. */
export function readAppConfig(appRoot = process.cwd()): Promise<AppConfig> {
  cached ??= readFile(resolve(appRoot, APP_CONFIG_FILE), "utf8").then(parseAppConfig);
  // A failed read must not stick: the next request retries and surfaces the error again.
  cached.catch(() => { cached = null; });
  return cached;
}
