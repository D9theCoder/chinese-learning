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
  // Express world art (GLB models, textures, sky plates) loads on demand, never precached.
  globPublicPatterns: ["**/*", "!hanzi-data/**/*", "!phonetics/**/*", "!world/**/*", "!sw*", "!swe-worker*"],
  additionalPrecacheEntries: [
    "/learn",
    "/practice",
    "/writing",
    "/offline",
    "/express",
    "/review",
    "/settings",
    "/vocabulary",
  ].map((url) => ({ url, revision })),
});
const config: NextConfig = {
  poweredByHeader: false,
  // Saved source copies are trusted only by the release that saved them (lib/storage/source-cache.ts).
  env: { NEXT_PUBLIC_APP_RELEASE: revision.slice(0, 16) },
  reactStrictMode: true,
  experimental: {
    agentUpgrade: "security",
    optimizePackageImports: ["radix-ui"],
    // Server-rendered pages depend only on the corpus and the language cookie, never on
    // learner data, so the router may reuse a visited page. A language change still
    // refetches: LanguageRefresh calls router.refresh(), which clears this cache.
    staleTimes: { dynamic: 1800, static: 1800 },
  },
  outputFileTracingIncludes: {
    "/*": [
      "./manifest.json",
      "./books/**/*",
      "./schemas/*.json",
      "./generated/*.json",
      "./lib/express/curation/*.json",
      "./lib/express/world/*.json",
      "./content/express/**/*.json",
      "./lib/quiz/bank/*.json",
      "./lib/learning/translations.ts",
      "./lib/learning/translations/*.ts",
      "./scripts/build_express_catalog.py",
    ],
  },
  async redirects() {
    // Specialized HSK topics were removed; old links and bookmarks land on Express Learn.
    return [{ source: "/express/topics/:path*", destination: "/express", permanent: true }];
  },
  async headers() {
    return [
      {
        // Express world art keeps its file names between releases, so it is never immutable:
        // reused for an hour, then served from cache for a week while it revalidates.
        source: "/world/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=604800" }],
      },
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
