import { NextResponse } from "next/server";
import { startDeviceLogin } from "@/lib/tutor/chatgpt-auth.server";
import { errorResponse, rejectForeign, tutorHeaders } from "@/lib/tutor/request.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const rejected = rejectForeign(request);
  if (rejected) return rejected;
  try {
    return NextResponse.json(await startDeviceLogin(), { headers: tutorHeaders });
  } catch (error) {
    return errorResponse(error);
  }
}
