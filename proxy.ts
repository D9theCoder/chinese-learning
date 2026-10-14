import { NextResponse, type NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  const hostname = new URL(
    `http://${request.headers.get("host") || request.nextUrl.host}`,
  ).hostname;
  if (!["localhost", "127.0.0.1", "[::1]", "::1"].includes(hostname)) {
    return new NextResponse(
      "This prototype is restricted to local use. Configure authenticated private hosting and confirm content rights before remote access.",
      { status: 403 },
    );
  }
  return NextResponse.next();
}
export const config = {
  matcher: ["/api/:path*", "/", "/lessons/:path*", "/appendices/:path*"],
};
