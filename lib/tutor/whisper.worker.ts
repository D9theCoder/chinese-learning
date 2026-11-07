/// <reference lib="webworker" />
import { env, pipeline, Tensor } from "@huggingface/transformers";

/** On-device Whisper. Runs in a worker so loading and decoding never block the page.
 * Transformers.js does not detect the spoken language (it silently assumes English), so this
 * worker reads Whisper's own language scores and picks among the languages learners use here. */
export type WhisperRequest = { id: number; samples: Float32Array } | { id: number; warm: true };
export type WhisperReply =
  | { id: number; type: "progress"; loaded: number; total: number }
  | { id: number; type: "ready"; device: string }
  | { id: number; type: "text"; text: string }
  | { id: number; type: "error"; message: string };

env.allowLocalModels = false;

type Output = { text: string } | { text: string }[];
type Recognizer = ((audio: Float32Array, options: Record<string, unknown>) => Promise<Output>) & {
  processor: (audio: Float32Array) => Promise<{ input_features: unknown }>;
  model: ((inputs: Record<string, unknown>) => Promise<{ logits: { data: ArrayLike<number> } }>) & {
    generation_config: { decoder_start_token_id: number; lang_to_id: Record<string, number> };
  };
};
let recognizer: Promise<{ run: Recognizer; device: string }> | null = null;

/** The languages the tutor hears. Restricting the choice is what keeps detection reliable on short clips. */
const spoken = ["zh", "en", "id"] as const;

async function detectLanguage(run: Recognizer, samples: Float32Array): Promise<(typeof spoken)[number]> {
  try {
    const config = run.model.generation_config;
    const { input_features } = await run.processor(samples.subarray(0, 30 * 16_000));
    const start = new Tensor("int64", BigInt64Array.from([BigInt(config.decoder_start_token_id)]), [1, 1]);
    const { logits } = await run.model({ input_features, decoder_input_ids: start });
    let best: (typeof spoken)[number] = spoken[0];
    let bestScore = -Infinity;
    for (const code of spoken) {
      const score = Number(logits.data[config.lang_to_id[`<|${code}|>`]]);
      if (score > bestScore) [best, bestScore] = [code, score];
    }
    return best;
  } catch {
    // Chinese is the app's subject, so it is the safest guess if the scores cannot be read.
    return "zh";
  }
}

async function webGpu() {
  try {
    return !!(await (navigator as unknown as { gpu?: { requestAdapter(): Promise<unknown> } }).gpu?.requestAdapter());
  } catch {
    return false;
  }
}

function load(report: (loaded: number, total: number) => void) {
  recognizer ??= (async () => {
    const gpu = await webGpu();
    const files = new Map<string, { loaded: number; total: number }>();
    const progress_callback = (event: { status: string; file?: string; loaded?: number; total?: number }) => {
      if (event.status !== "progress" || !event.file) return;
      files.set(event.file, { loaded: event.loaded ?? 0, total: event.total ?? 0 });
      let loaded = 0;
      let total = 0;
      for (const file of files.values()) {
        loaded += file.loaded;
        total += file.total;
      }
      report(loaded, total);
    };
    // The larger model is only worth its download where the GPU makes it fast.
    const created = gpu
      ? await pipeline("automatic-speech-recognition", "onnx-community/whisper-small", {
          device: "webgpu",
          dtype: { encoder_model: "fp16", decoder_model_merged: "q4" },
          progress_callback,
        })
      : await pipeline("automatic-speech-recognition", "onnx-community/whisper-base", { dtype: "q8", progress_callback });
    return { run: created as unknown as Recognizer, device: gpu ? "webgpu" : "wasm" };
  })().catch((error) => {
    recognizer = null;
    throw error;
  });
  return recognizer;
}

self.onmessage = async (event: MessageEvent<WhisperRequest>) => {
  const request = event.data;
  const reply = (message: WhisperReply) => self.postMessage(message);
  try {
    const model = await load((loaded, total) => reply({ id: request.id, type: "progress", loaded, total }));
    if ("warm" in request) {
      reply({ id: request.id, type: "ready", device: model.device });
      return;
    }
    const language = await detectLanguage(model.run, request.samples);
    const output = await model.run(request.samples, { task: "transcribe", language, chunk_length_s: 30, stride_length_s: 5, return_timestamps: false });
    const text = (Array.isArray(output) ? output.map((item) => item.text).join(" ") : output.text).trim();
    reply({ id: request.id, type: "text", text });
  } catch (error) {
    reply({ id: request.id, type: "error", message: error instanceof Error ? error.message : String(error) });
  }
};
