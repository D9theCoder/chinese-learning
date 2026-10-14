import type { NextConfig } from "next";
import withSerwistInit from "@serwist/next";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

// Webpack is explicit in package scripts, matching @serwist/next's integration.
const hash = createHash("sha256");
function hashSources(path: string) {
  for (const entry of readdirSync(path, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name),
  )) {
    const target = join(path, entry.name);
    if (entry.isDirectory()) hashSources(target);
    else if (/\.(?:tsx?|css)$/.test(entry.name))
      hash.update(target).update(readFileSync(target));
  }
}
for (const path of ["app", "components", "lib"]) hashSources(path);
const revision = hash.digest("hex");
const withSerwist = withSerwistInit({
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
  disable: process.env.NODE_ENV === "development",
  register: false,
  cacheOnNavigation: false,
  reloadOnOnline: false,
  globPublicPatterns: ["**/*", "!hanzi-data/**/*", "!sw*", "!swe-worker*"],
  additionalPrecacheEntries: [
    "/study",
    "/writing",
    "/offline",
    "/downloads",
    "/review",
    "/settings",
    "/vocabulary",
  ].map((url) => ({ url, revision })),
});
const config: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  experimental: {
    optimizePackageImports: ["radix-ui"],
  },
  outputFileTracingIncludes: {
    "/api/corpus/**/*": [
      "./manifest.json",
      "./books/dc2-ec1/**/*",
      "./schemas/*.json",
      "./generated/*.json",
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "same-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};
export default withSerwist(config);
