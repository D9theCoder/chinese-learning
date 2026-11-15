import { NextResponse, type NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  const hostname = new URL(
    `http://${request.headers.get("host") || request.nextUrl.host}`,
  ).hostname;
  // This opt-in relies on Vercel Authentication being enabled on the project.
  // Never enable either opt-in for a public project.
  const protectedPreview =
    process.env.CHINESE_VERCEL_PROTECTED_PREVIEW === "1" &&
    process.env.VERCEL === "1" &&
    process.env.VERCEL_ENV === "preview" &&
    [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL].some(
      (allowedHost) => Boolean(allowedHost) && allowedHost === hostname,
    );
  const protectedProduction =
    process.env.CHINESE_VERCEL_PROTECTED_PRODUCTION === "1" &&
    process.env.VERCEL === "1" &&
    process.env.VERCEL_ENV === "production" &&
    [
      process.env.VERCEL_URL,
      process.env.VERCEL_PROJECT_PRODUCTION_URL,
      process.env.CHINESE_VERCEL_PRODUCTION_HOST,
    ].some((allowedHost) => Boolean(allowedHost) && allowedHost === hostname);
  if (
    !["localhost", "127.0.0.1", "[::1]", "::1"].includes(hostname) &&
    !protectedPreview &&
    !protectedProduction
  ) {
    return new NextResponse(
      "This prototype is restricted to local use. Configure authenticated private hosting and confirm content rights before remote access.",
      { status: 403 },
    );
  }
  // The AI tutor is disabled unless the build opts in (lib/tutor/enabled.ts).
  if (request.nextUrl.pathname.startsWith("/api/tutor") && process.env.NEXT_PUBLIC_TUTOR_ENABLED !== "true") {
    return new NextResponse("The tutor is disabled.", { status: 404 });
  }
  return NextResponse.next();
}
export const config = {
  matcher: [
    "/api/:path*",
    "/",
    "/lessons/:path*",
    "/appendices/:path*",
    "/express/:path*",
    // The quiz pages server-render textbook content, so they stay inside the
    // same private-hosting boundary. `:path*` also matches `/quiz` itself.
    "/quiz/:path*",
  ],
};
