import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { chmod, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { KeyProtocol } from "./types";

/**
 * Credentials are sealed with AES-256-GCM under a key only the server holds.
 * The browser stores the sealed string and sends it back with each request;
 * it never receives a key or token in plain text. The sealed payload binds
 * the endpoint to the key, so a stored credential cannot be redirected to a
 * different host.
 */
export type ApiKeyCredential = {
  kind: "api-key";
  protocol: KeyProtocol;
  baseUrl: string;
  apiKey: string;
};
export type ChatGptCredential = {
  kind: "chatgpt";
  accessToken: string;
  refreshToken: string;
  accountId: string;
  expiresAt: number;
  email?: string;
};
export type Credential = ApiKeyCredential | ChatGptCredential;

const version = "v1";
const aad = Buffer.from("chinese-learning/tutor-credential/v1");
let cachedKey: Promise<Buffer> | null = null;

export class VaultError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "VaultError";
  }
}

async function loadKey(): Promise<Buffer> {
  const configured = process.env.CHINESE_TUTOR_VAULT_KEY?.trim();
  if (configured) {
    const key = Buffer.from(configured, "base64");
    if (key.length !== 32) throw new VaultError("CHINESE_TUTOR_VAULT_KEY must be 32 bytes encoded as base64.");
    return key;
  }
  if (process.env.VERCEL === "1") {
    throw new VaultError("Set CHINESE_TUTOR_VAULT_KEY in the deployment environment to store tutor credentials.");
  }
  // Local use: generate one key per checkout, readable only by its owner.
  const directory = join(process.cwd(), ".data");
  const file = join(directory, "tutor-vault.key");
  try {
    const key = Buffer.from((await readFile(file, "utf8")).trim(), "base64");
    if (key.length === 32) return key;
    // Replacing a damaged key would make every saved credential unreadable.
    throw new VaultError(`The tutor key file ${file} is damaged. Delete it and add your providers again.`);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  const key = randomBytes(32);
  await mkdir(directory, { recursive: true, mode: 0o700 });
  try {
    // "wx" fails if another request created the key first; use that one.
    await writeFile(file, key.toString("base64"), { mode: 0o600, flag: "wx" });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") return loadKey();
    throw error;
  }
  await chmod(file, 0o600).catch(() => {});
  return key;
}

function vaultKey() {
  cachedKey ??= loadKey().catch((error) => {
    cachedKey = null;
    throw error;
  });
  return cachedKey;
}

export async function seal(credential: Credential): Promise<string> {
  const key = await vaultKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(aad);
  const body = Buffer.concat([cipher.update(JSON.stringify(credential), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${version}.${Buffer.concat([iv, tag, body]).toString("base64url")}`;
}

export async function unseal(sealed: unknown): Promise<Credential> {
  if (typeof sealed !== "string" || !sealed.startsWith(`${version}.`) || sealed.length > 16_000) {
    throw new VaultError("The saved credential is not readable. Add the provider again.");
  }
  const key = await vaultKey();
  const raw = Buffer.from(sealed.slice(version.length + 1), "base64url");
  if (raw.length < 29) throw new VaultError("The saved credential is not readable. Add the provider again.");
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12));
    decipher.setAAD(aad);
    decipher.setAuthTag(raw.subarray(12, 28));
    const text = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
    const value = JSON.parse(text) as Credential;
    if (value.kind !== "api-key" && value.kind !== "chatgpt") throw new Error("kind");
    return value;
  } catch {
    throw new VaultError("The saved credential was sealed by a different server key. Add the provider again.");
  }
}

/** A short, non-reversible label so the learner can tell keys apart. */
export function fingerprint(secret: string): string {
  return createHash("sha256").update(secret).digest("hex").slice(0, 8);
}
