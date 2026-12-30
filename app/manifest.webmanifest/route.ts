import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export function GET() {
  return Response.json({
    id: "/",
    name: "EZ Chinese",
    short_name: "EZ Chinese",
    description: "Your private Chinese study library.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f8f8f5",
    theme_color: "#f8f8f5",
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
