import "server-only";
import type { ChatGptCredential } from "./vault.server";

/**
 * ChatGPT sign-in through OpenAI's device-code flow, the same public client
 * the Codex CLI uses (`codex login --device-auth`). The browser only sees the
 * one-time user code; tokens are sealed before they leave the server.
 */
const chatgptIssuer = "https://auth.openai.com";
export const chatgptClientId = "app_EMoamEEZ73f0CkXaXp7hrann";
// The Codex backend filters its model list by this version, so keep it in step
// with the Codex CLI release this app mirrors.
export const codexClientVersion = "0.167.0";

export class ChatGptAuthError extends Error {
  constructor(message: string, readonly status = 502) {
    super(message);
    this.name = "ChatGptAuthError";
  }
}

export type DeviceCode = { deviceAuthId: string; userCode: string; verificationUrl: string; interval: number };

export async function startDeviceLogin(fetcher: typeof fetch = fetch): Promise<DeviceCode> {
  const response = await fetcher(`${chatgptIssuer}/api/accounts/deviceauth/usercode`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: chatgptClientId }),
    signal: AbortSignal.timeout(20_000),
  });
  if (response.status === 404) throw new ChatGptAuthError("ChatGPT device sign-in is not available right now.");
  if (!response.ok) throw new ChatGptAuthError(`ChatGPT sign-in could not start (status ${response.status}).`);
  const body = (await response.json()) as { device_auth_id?: string; user_code?: string; usercode?: string; interval?: string | number };
  const userCode = body.user_code ?? body.usercode;
  if (!body.device_auth_id || !userCode) throw new ChatGptAuthError("ChatGPT sign-in returned an unexpected response.");
  const interval = Number.parseInt(String(body.interval ?? "5").trim(), 10);
  return {
    deviceAuthId: body.device_auth_id,
    userCode,
    verificationUrl: `${chatgptIssuer}/codex/device`,
    interval: Number.isFinite(interval) && interval > 0 ? Math.min(interval, 30) : 5,
  };
}

type TokenResponse = { id_token?: string; access_token?: string; refresh_token?: string; expires_in?: number };

/** Polls once. Returns null while the learner has not approved the code. */
export async function pollDeviceLogin(
  deviceAuthId: string,
  userCode: string,
  fetcher: typeof fetch = fetch,
): Promise<ChatGptCredential | null> {
  const response = await fetcher(`${chatgptIssuer}/api/accounts/deviceauth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ device_auth_id: deviceAuthId, user_code: userCode }),
    signal: AbortSignal.timeout(20_000),
  });
  if (response.status === 403 || response.status === 404) return null;
  if (!response.ok) throw new ChatGptAuthError(`ChatGPT sign-in failed (status ${response.status}).`);
  const grant = (await response.json()) as { authorization_code?: string; code_verifier?: string };
  if (!grant.authorization_code || !grant.code_verifier) throw new ChatGptAuthError("ChatGPT sign-in returned an unexpected response.");
  const tokens = await tokenRequest(
    new URLSearchParams({
      grant_type: "authorization_code",
      code: grant.authorization_code,
      redirect_uri: `${chatgptIssuer}/deviceauth/callback`,
      client_id: chatgptClientId,
      code_verifier: grant.code_verifier,
    }),
    fetcher,
  );
  return credentialFromTokens(tokens);
}

async function tokenRequest(body: URLSearchParams, fetcher: typeof fetch): Promise<TokenResponse> {
  const response = await fetcher(`${chatgptIssuer}/oauth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    signal: AbortSignal.timeout(20_000),
  });
  if (response.status === 400 || response.status === 401) {
    throw new ChatGptAuthError("Your ChatGPT session has ended. Sign in again in Settings.", 401);
  }
  if (!response.ok) throw new ChatGptAuthError(`ChatGPT token request failed (status ${response.status}).`);
  return (await response.json()) as TokenResponse;
}

function decodeJwtClaims(token: string): Record<string, unknown> {
  const part = token.split(".")[1];
  if (!part) return {};
  try {
    return JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function credentialFromTokens(tokens: TokenResponse, previous?: ChatGptCredential): ChatGptCredential {
  if (!tokens.access_token) throw new ChatGptAuthError("ChatGPT sign-in did not return an access token.");
  const access = decodeJwtClaims(tokens.access_token);
  const id = tokens.id_token ? decodeJwtClaims(tokens.id_token) : {};
  const auth = (access["https://api.openai.com/auth"] ?? id["https://api.openai.com/auth"] ?? {}) as Record<string, unknown>;
  const accountId = typeof auth.chatgpt_account_id === "string" ? auth.chatgpt_account_id : previous?.accountId;
  if (!accountId) throw new ChatGptAuthError("This ChatGPT account has no workspace for Codex models.");
  const exp = typeof access.exp === "number" ? access.exp * 1000 : Date.now() + (tokens.expires_in ?? 3600) * 1000;
  const profile = (access["https://api.openai.com/profile"] ?? {}) as Record<string, unknown>;
  const email = typeof id.email === "string" ? id.email : typeof profile.email === "string" ? profile.email : previous?.email;
  return {
    kind: "chatgpt",
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token ?? previous?.refreshToken ?? "",
    accountId,
    expiresAt: exp,
    email,
  };
}

/** Refreshes when the access token is within five minutes of expiring. */
export async function ensureFresh(
  credential: ChatGptCredential,
  fetcher: typeof fetch = fetch,
): Promise<{ credential: ChatGptCredential; refreshed: boolean }> {
  if (credential.expiresAt - Date.now() > 5 * 60_000) return { credential, refreshed: false };
  if (!credential.refreshToken) throw new ChatGptAuthError("Your ChatGPT session has ended. Sign in again in Settings.", 401);
  const tokens = await tokenRequest(
    new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: credential.refreshToken,
      client_id: chatgptClientId,
      scope: "openid profile email",
    }),
    fetcher,
  );
  return { credential: credentialFromTokens(tokens, credential), refreshed: true };
}

export function codexHeaders(credential: ChatGptCredential): Record<string, string> {
  return {
    Authorization: `Bearer ${credential.accessToken}`,
    "chatgpt-account-id": credential.accountId,
    "OpenAI-Beta": "responses=experimental",
    originator: "codex_cli_rs",
  };
}

/**
 * Used when the Codex models endpoint fails for any reason other than a
 * rejected sign-in; the learner can still add other model names by hand.
 *
 * This is a static snapshot, not a live list. It holds the models Codex CLI
 * 0.167.0 lists as visible (`visibility: "list"`) in
 * `~/.codex/models_cache.json`, in that file's `priority` order. Hidden
 * models and ones without API support are left out. To refresh it, copy the
 * visible slugs from a newer cache and bump `codexClientVersion` to match.
 */
export const fallbackCodexModels = [
  // Cache priority order: the GPT-6 family first, then GPT-5.6.
  "gpt-6.1-sol",
  "gpt-6-astra",
  "gpt-6.1-terra",
  "gpt-6-sol",
  "gpt-6-luna",
  "gpt-5.6-sol",
  "gpt-5.6-terra",
  "gpt-5.6-luna",
];
