/** Minimal server-sent-events reader shared by provider adapters and the
 * browser chat client. Yields each event's `event` name and joined `data`. */
export type SseMessage = { event?: string; data: string };

export async function* readSse(body: ReadableStream<Uint8Array>): AsyncGenerator<SseMessage> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let event: string | undefined;
  let data: string[] = [];
  let ended = false;
  const flush = (): SseMessage | null => {
    if (!data.length && event === undefined) return null;
    const message = { event, data: data.join("\n") };
    event = undefined;
    data = [];
    return message;
  };
  try {
    while (!ended) {
      const { value, done } = await reader.read();
      ended = done;
      // A stream may stop without closing its last line; a line end completes it.
      buffer += done ? `${decoder.decode()}\n` : decoder.decode(value, { stream: true });
      let index: number;
      while ((index = buffer.search(/\r\n|\r|\n/)) >= 0) {
        // A trailing "\r" may be the first half of "\r\n" split across chunks.
        if (buffer[index] === "\r" && index === buffer.length - 1 && !ended) break;
        const line = buffer.slice(0, index);
        buffer = buffer.slice(index + (buffer.startsWith("\r\n", index) ? 2 : 1));
        if (line === "") {
          const message = flush();
          if (message) yield message;
          continue;
        }
        if (line.startsWith(":")) continue;
        const colon = line.indexOf(":");
        const field = colon < 0 ? line : line.slice(0, colon);
        let value = colon < 0 ? "" : line.slice(colon + 1);
        if (value.startsWith(" ")) value = value.slice(1);
        if (field === "event") event = value;
        else if (field === "data") data.push(value);
      }
    }
    const message = flush();
    if (message) yield message;
  } finally {
    reader.releaseLock();
  }
}

/** Splits `<think>…</think>` reasoning that some OpenAI-compatible hosts
 * inline at the start of message content into a separate raw channel. Text that
 * could be the start of a tag is held back until the next chunk; pass null
 * once the stream ends so that nothing held back is lost. */
export function createThinkSplitter() {
  let state: "start" | "thinking" | "thought" | "answer" = "start";
  let pending = "";
  return (chunk: string | null): { reasoning: string; text: string } => {
    const last = chunk === null;
    pending += chunk ?? "";
    let reasoning = "";
    let text = "";
    if (state === "start") {
      const trimmed = pending.trimStart();
      if (!trimmed) return { reasoning, text };
      if (!last && "<think>".startsWith(trimmed) && trimmed.length < 7) return { reasoning, text };
      if (trimmed.startsWith("<think>")) {
        state = "thinking";
        pending = trimmed.slice(7);
      } else {
        state = "answer";
      }
    }
    if (state === "thinking") {
      const end = pending.indexOf("</think>");
      if (end >= 0) {
        reasoning += pending.slice(0, end);
        pending = pending.slice(end + 8);
        state = "thought";
      } else {
        // Hold back a possible partial closing tag.
        const keep = last ? 0 : Math.min(pending.length, 7);
        let split = pending.length;
        for (let size = keep; size > 0; size--) {
          if ("</think>".startsWith(pending.slice(-size))) {
            split = pending.length - size;
            break;
          }
        }
        reasoning += pending.slice(0, split);
        pending = pending.slice(split);
        return { reasoning, text };
      }
    }
    if (state === "thought") {
      pending = pending.trimStart();
      if (pending) state = "answer";
    }
    text += pending;
    pending = "";
    return { reasoning, text };
  };
}
