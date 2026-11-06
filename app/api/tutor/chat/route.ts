import { ensureFresh } from "@/lib/tutor/chatgpt-auth.server";
import { ProviderError, streamChat } from "@/lib/tutor/providers.server";
import { chatSchema, errorResponse, readJson, rejectForeign, tutorHeaders } from "@/lib/tutor/request.server";
import type { ChatEvent } from "@/lib/tutor/types";
import { seal, unseal } from "@/lib/tutor/vault.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Streams one tutor reply as server-sent events of normalized ChatEvents. */
export async function POST(request: Request) {
  const rejected = rejectForeign(request);
  if (rejected) return rejected;
  let input;
  let credential;
  let refreshed: string | undefined;
  try {
    input = await readJson(request, chatSchema, 4_200_000);
    credential = await unseal(input.credential);
    if (credential.kind === "chatgpt") {
      const fresh = await ensureFresh(credential);
      credential = fresh.credential;
      if (fresh.refreshed) refreshed = await seal(credential);
    }
  } catch (error) {
    return errorResponse(error);
  }
  const encoder = new TextEncoder();
  const upstream = new AbortController();
  request.signal.addEventListener("abort", () => upstream.abort(), { once: true });
  const timeout = setTimeout(() => upstream.abort(new DOMException("Timed out", "TimeoutError")), 290_000);
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: ChatEvent) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      try {
        if (refreshed) send({ type: "credential", credential: refreshed });
        for await (const event of streamChat(credential, input.model, input.effort, input.messages, input.context, upstream.signal)) {
          send(event);
          if (event.type === "error" || event.type === "done") break;
        }
      } catch (error) {
        if (!request.signal.aborted) {
          send({
            type: "error",
            message:
              error instanceof ProviderError
                ? error.message
                : upstream.signal.aborted
                  ? "The provider did not finish in time."
                  : "The connection to the provider was interrupted. Retry the message.",
          });
        }
      } finally {
        clearTimeout(timeout);
        try {
          controller.close();
        } catch {
          // Client already went away.
        }
      }
    },
    cancel() {
      upstream.abort();
      clearTimeout(timeout);
    },
  });
  return new Response(stream, {
    headers: {
      ...tutorHeaders,
      "Content-Type": "text/event-stream; charset=utf-8",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
