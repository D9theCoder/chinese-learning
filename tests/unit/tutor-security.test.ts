import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const key = Buffer.alloc(32, 7).toString("base64");

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("CHINESE_TUTOR_VAULT_KEY", key);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function jwt(claims: Record<string, unknown>) {
  return `e30.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.sig`;
}

function appRequest(path: string, body: unknown, headers: Record<string, string> = {}) {
  return new Request(`http://127.0.0.1:3000${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", host: "127.0.0.1:3000", "sec-fetch-site": "same-origin", "x-tutor-client": "1", ...headers },
    body: JSON.stringify(body),
  });
}

describe("credential vault", () => {
  it("seals credentials without exposing the key and binds the endpoint", async () => {
    const { seal, unseal } = await import("@/lib/tutor/vault.server");
    const credential = { kind: "api-key" as const, protocol: "openai-chat" as const, baseUrl: "https://api.example.com/v1", apiKey: "sk-secret-123" };
    const sealed = await seal(credential);
    expect(sealed.startsWith("v1.")).toBe(true);
    expect(sealed).not.toContain("sk-secret");
    expect(Buffer.from(sealed.slice(3), "base64url").toString("latin1")).not.toContain("sk-secret");
    expect(await unseal(sealed)).toEqual(credential);
    expect(await seal(credential)).not.toBe(sealed);
  });

  it("rejects tampered credentials and credentials from another server key", async () => {
    const { seal, unseal } = await import("@/lib/tutor/vault.server");
    const sealed = await seal({ kind: "api-key", protocol: "anthropic", baseUrl: "https://api.anthropic.com", apiKey: "k" });
    const raw = Buffer.from(sealed.slice(3), "base64url");
    raw[raw.length - 1] ^= 1;
    await expect(unseal(`v1.${raw.toString("base64url")}`)).rejects.toThrow(/different server key/);
    await expect(unseal("plain-text")).rejects.toThrow(/not readable/);
    vi.resetModules();
    vi.stubEnv("CHINESE_TUTOR_VAULT_KEY", Buffer.alloc(32, 9).toString("base64"));
    const other = await import("@/lib/tutor/vault.server");
    await expect(other.unseal(sealed)).rejects.toThrow(/different server key/);
  });

  it("creates an owner-only local key file when no key is configured", async () => {
    const directory = await mkdtemp(join(tmpdir(), "tutor-vault-"));
    vi.stubEnv("CHINESE_TUTOR_VAULT_KEY", "");
    vi.spyOn(process, "cwd").mockReturnValue(directory);
    try {
      const { seal, unseal } = await import("@/lib/tutor/vault.server");
      const sealed = await seal({ kind: "api-key", protocol: "openai-chat", baseUrl: "http://localhost:11434/v1", apiKey: "local" });
      const file = join(directory, ".data", "tutor-vault.key");
      expect(Buffer.from((await readFile(file, "utf8")).trim(), "base64")).toHaveLength(32);
      if (process.platform !== "win32") expect((await stat(file)).mode & 0o077).toBe(0);
      expect((await unseal(sealed)).kind).toBe("api-key");
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("requires a configured key on Vercel", async () => {
    vi.stubEnv("CHINESE_TUTOR_VAULT_KEY", "");
    vi.stubEnv("VERCEL", "1");
    const { seal } = await import("@/lib/tutor/vault.server");
    await expect(seal({ kind: "api-key", protocol: "openai-chat", baseUrl: "https://a.b", apiKey: "k" })).rejects.toThrow(/CHINESE_TUTOR_VAULT_KEY/);
  });
});

describe("ChatGPT device sign-in", () => {
  it("waits while pending, then exchanges the code and reads the account", async () => {
    const { pollDeviceLogin, startDeviceLogin, chatgptClientId } = await import("@/lib/tutor/chatgpt-auth.server");
    const start = vi.fn(async () => Response.json({ device_auth_id: "dev", usercode: "ABCD-1234", interval: "3" }));
    expect(await startDeviceLogin(start as typeof fetch)).toEqual({
      deviceAuthId: "dev",
      userCode: "ABCD-1234",
      verificationUrl: "https://auth.openai.com/codex/device",
      interval: 3,
    });
    expect(JSON.parse(String((start.mock.calls[0] as unknown as [string, RequestInit])[1].body))).toEqual({ client_id: chatgptClientId });

    const pending = vi.fn(async () => new Response("", { status: 403 }));
    expect(await pollDeviceLogin("dev", "ABCD-1234", pending as typeof fetch)).toBeNull();

    const exp = Math.floor(Date.now() / 1000) + 3600;
    const access = jwt({ exp, "https://api.openai.com/auth": { chatgpt_account_id: "acct-1" } });
    const calls: [string, RequestInit][] = [];
    const complete = vi.fn(async (url: string, init: RequestInit) => {
      calls.push([url, init]);
      if (url.endsWith("/deviceauth/token")) return Response.json({ authorization_code: "code", code_challenge: "c", code_verifier: "verifier" });
      return Response.json({ access_token: access, refresh_token: "refresh", id_token: jwt({ email: "me@example.com" }) });
    });
    const credential = await pollDeviceLogin("dev", "ABCD-1234", complete as unknown as typeof fetch);
    expect(credential).toMatchObject({ kind: "chatgpt", accountId: "acct-1", refreshToken: "refresh", email: "me@example.com", expiresAt: exp * 1000 });
    const form = new URLSearchParams(String(calls[1][1].body));
    expect(calls[1][0]).toBe("https://auth.openai.com/oauth/token");
    expect(form.get("redirect_uri")).toBe("https://auth.openai.com/deviceauth/callback");
    expect(form.get("code_verifier")).toBe("verifier");
  });

  it("refreshes tokens close to expiry and keeps the account", async () => {
    const { ensureFresh } = await import("@/lib/tutor/chatgpt-auth.server");
    const fresh = { kind: "chatgpt" as const, accessToken: "a", refreshToken: "r", accountId: "acct", expiresAt: Date.now() + 3_600_000 };
    expect(await ensureFresh(fresh, vi.fn() as unknown as typeof fetch)).toEqual({ credential: fresh, refreshed: false });
    const renewed = jwt({ exp: Math.floor(Date.now() / 1000) + 7200 });
    const fetcher = vi.fn(async () => Response.json({ access_token: renewed }));
    const result = await ensureFresh({ ...fresh, expiresAt: Date.now() + 1000 }, fetcher as unknown as typeof fetch);
    expect(result.refreshed).toBe(true);
    expect(result.credential).toMatchObject({ accessToken: renewed, refreshToken: "r", accountId: "acct" });
    const expired = vi.fn(async () => new Response("", { status: 401 }));
    await expect(ensureFresh({ ...fresh, expiresAt: 0 }, expired as unknown as typeof fetch)).rejects.toThrow(/Sign in again/);
  });
});

describe("tutor API routes", () => {
  it("rejects cross-site requests and requests without the app header", async () => {
    const { POST } = await import("@/app/api/tutor/credentials/route");
    const crossSite = await POST(appRequest("/api/tutor/credentials", {}, { "sec-fetch-site": "cross-site" }));
    expect(crossSite.status).toBe(403);
    const noHeader = await POST(appRequest("/api/tutor/credentials", {}, { "x-tutor-client": "0" }));
    expect(noHeader.status).toBe(403);
  });

  it("returns a sealed credential and fingerprint, never the key", async () => {
    const { POST } = await import("@/app/api/tutor/credentials/route");
    const response = await POST(appRequest("/api/tutor/credentials", { protocol: "openai-chat", baseUrl: "https://api.example.com/v1/", apiKey: " sk-live-abcdef " }));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    const text = await response.text();
    expect(text).not.toContain("sk-live");
    const body = JSON.parse(text) as { credential: string; baseUrl: string; fingerprint: string };
    expect(body.baseUrl).toBe("https://api.example.com/v1");
    expect(body.fingerprint).toMatch(/^[0-9a-f]{8}$/);
    const { unseal } = await import("@/lib/tutor/vault.server");
    expect(await unseal(body.credential)).toMatchObject({ apiKey: "sk-live-abcdef" });
  });

  it("validates input before contacting a provider", async () => {
    const { POST } = await import("@/app/api/tutor/chat/route");
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const response = await POST(appRequest("/api/tutor/chat", { credential: "v1.xxxxxxxx", model: "m", effort: "turbo", messages: [] }));
    expect(response.status).toBe(400);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("streams normalized events from the provider", async () => {
    const { seal } = await import("@/lib/tutor/vault.server");
    const credential = await seal({ kind: "api-key", protocol: "openai-chat", baseUrl: "https://api.example.com/v1", apiKey: "sk-x" });
    const upstream = ['data: {"choices":[{"delta":{"reasoning_content":"hmm"}}]}\n\n', 'data: {"choices":[{"delta":{"content":"你好"}}]}\n\n', "data: [DONE]\n\n"];
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(upstream.join(""), { status: 200, headers: { "content-type": "text/event-stream" } })),
    );
    const { POST } = await import("@/app/api/tutor/chat/route");
    const response = await POST(
      appRequest("/api/tutor/chat", { credential, model: "m", effort: "auto", messages: [{ role: "user", parts: [{ type: "text", text: "hi" }] }] }),
    );
    expect(response.headers.get("content-type")).toContain("text/event-stream");
    const events = (await response.text())
      .split("\n\n")
      .filter(Boolean)
      .map((frame) => JSON.parse(frame.replace(/^data: /, "")));
    expect(events).toEqual([
      { type: "reasoning", kind: "raw", delta: "hmm" },
      { type: "text", delta: "你好" },
      { type: "done" },
    ]);
  });

  it("reports provider failures without leaking the key", async () => {
    const { seal } = await import("@/lib/tutor/vault.server");
    const credential = await seal({ kind: "api-key", protocol: "openai-chat", baseUrl: "https://api.example.com/v1", apiKey: "sk-should-not-leak" });
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 401 })));
    const { POST } = await import("@/app/api/tutor/models/route");
    const response = await POST(appRequest("/api/tutor/models", { credential }));
    expect(response.status).toBe(401);
    const text = await response.text();
    expect(text).toContain("rejected the credentials");
    expect(text).not.toContain("sk-should-not-leak");
  });
});
