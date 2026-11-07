import { NextResponse } from "next/server";
import { pollDeviceLogin } from "@/lib/tutor/chatgpt-auth.server";
import { errorResponse, pollSchema, readJson, rejectForeign, tutorHeaders } from "@/lib/tutor/request.server";
import { fingerprint, seal } from "@/lib/tutor/vault.server";
import { limits } from "@/lib/tutor/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const rejected = rejectForeign(request);
  if (rejected) return rejected;
  try {
    const input = await readJson(request, pollSchema, limits.body.poll);
    const credential = await pollDeviceLogin(input.deviceAuthId, input.userCode);
    if (!credential) return NextResponse.json({ status: "pending" }, { headers: tutorHeaders });
    return NextResponse.json(
      {
        status: "complete",
        credential: await seal(credential),
        email: credential.email,
        fingerprint: fingerprint(credential.accountId),
      },
      { headers: tutorHeaders },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
