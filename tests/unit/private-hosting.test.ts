import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { config, proxy } from "@/proxy";

afterEach(() => vi.unstubAllEnvs());

function request(host: string) {
  return new NextRequest(`https://${host}/api/corpus/items/dc2-ec1-l04-v003`, {
    headers: { host },
  });
}

function previewEnvironment() {
  vi.stubEnv("CHINESE_VERCEL_PROTECTED_PREVIEW", "1");
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("VERCEL_ENV", "preview");
  vi.stubEnv("VERCEL_URL", "chinese-learning-preview.vercel.app");
  vi.stubEnv("VERCEL_BRANCH_URL", "chinese-learning-git-study.vercel.app");
}

function productionEnvironment() {
  vi.stubEnv("CHINESE_VERCEL_PROTECTED_PRODUCTION", "1");
  vi.stubEnv("CHINESE_VERCEL_PRODUCTION_HOST", "chinese.kevinpurnomo.my.id");
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("VERCEL_URL", "chinese-learning-production.vercel.app");
  vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "chinese-learning-beta.vercel.app");
}

describe("private hosting boundary", () => {
  it.each(["localhost", "127.0.0.1", "[::1]"])(
    "allows local study at %s", (host) => {
      expect(proxy(request(host)).status).toBe(200);
    },
  );

  it("rejects remote access without the explicit hosting opt-in", () => {
    previewEnvironment();
    vi.stubEnv("CHINESE_VERCEL_PROTECTED_PREVIEW", "");
    expect(proxy(request("chinese-learning-preview.vercel.app")).status).toBe(403);
  });

  it.each([
    "chinese-learning-preview.vercel.app",
    "chinese-learning-git-study.vercel.app",
  ])("allows the protected preview host %s", (host) => {
    previewEnvironment();
    expect(proxy(request(host)).status).toBe(200);
  });

  it.each(["production", "development"])(
    "does not enable remote access in %s", (environment) => {
      previewEnvironment();
      vi.stubEnv("VERCEL_ENV", environment);
      expect(proxy(request("chinese-learning-preview.vercel.app")).status).toBe(403);
    },
  );

  it("rejects unrecognized hosts and non-Vercel hosting", () => {
    previewEnvironment();
    expect(proxy(request("example.com")).status).toBe(403);
    vi.stubEnv("VERCEL", "");
    expect(proxy(request("chinese-learning-preview.vercel.app")).status).toBe(403);
  });

  it.each([
    "chinese.kevinpurnomo.my.id",
    "chinese-learning-production.vercel.app",
    "chinese-learning-beta.vercel.app",
  ])("allows protected production at %s", (host) => {
    productionEnvironment();
    expect(proxy(request(host)).status).toBe(200);
  });

  it("requires a separate production opt-in", () => {
    productionEnvironment();
    vi.stubEnv("CHINESE_VERCEL_PROTECTED_PRODUCTION", "");
    vi.stubEnv("CHINESE_VERCEL_PROTECTED_PREVIEW", "1");
    expect(proxy(request("chinese.kevinpurnomo.my.id")).status).toBe(403);
  });

  it.each(["preview", "development"])(
    "does not apply the production opt-in to %s", (environment) => {
      productionEnvironment();
      vi.stubEnv("VERCEL_ENV", environment);
      expect(proxy(request("chinese.kevinpurnomo.my.id")).status).toBe(403);
    },
  );

  it("rejects production access on other hosts or outside Vercel", () => {
    productionEnvironment();
    expect(proxy(request("chinese.kevinpurnomo.my.id.example.com")).status).toBe(403);
    expect(proxy(request("example.com")).status).toBe(403);
    vi.stubEnv("VERCEL", "");
    expect(proxy(request("chinese.kevinpurnomo.my.id")).status).toBe(403);
  });
});

function gated(url: string) {
  return unstable_doesMiddlewareMatch({ config, url });
}

describe("private hosting matcher", () => {
  it.each([
    "/",
    "/api/corpus/items/dc2-ec1-l04-v003",
    "/lessons/4",
    "/appendices/dc2-ec1-app-lp01",
    "/express",
    "/express/words",
    "/quiz",
    "/quiz/play",
  ])("gates %s", (path) => {
    expect(gated(path)).toBe(true);
  });

  it("leaves unrelated pages and static assets ungated", () => {
    expect(gated("/settings")).toBe(false);
    expect(gated("/_next/static/chunks/app.js")).toBe(false);
  });
});
