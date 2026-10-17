import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export function GET() {
  return Response.json({
    id: "/",
    name: "Chinese learning",
    short_name: "Chinese study",
    description: "Your private Chinese study library.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f5f5f2",
    theme_color: "#123f44",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  } satisfies MetadataRoute.Manifest, {
    headers: { "Content-Type": "application/manifest+json" },
  });
}
