"use client";
import { useEffect, useRef, useState } from "react";
import type { ClipboardEvent, KeyboardEvent } from "react";
import { ArrowUp, ImagePlus, LoaderCircle, Mic, Square, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useT } from "@/lib/i18n/LanguageProvider";
import { transcribe } from "@/lib/tutor/client";
import {
  canDictateLive,
  canRecordAudio,
  isBraveBrowser,
  startClipRecorder,
  startLiveDictation,
  type ClipRecorder,
  type LiveDictation,
} from "@/lib/tutor/dictation.client";
import { acceptedImageTypes, ImageInputError, imageSrc, prepareImage } from "@/lib/tutor/images.client";
import { writePrefs } from "@/lib/tutor/prefs";
import { limits, type ImagePart } from "@/lib/tutor/types";
import { useTutor } from "./TutorProvider";

const languageCycle = { "zh-CN": "en-US", "en-US": "id-ID", "id-ID": "zh-CN" } as const;
const languageShort = { "zh-CN": "中", "en-US": "EN", "id-ID": "ID" } as const;
const languageName = { "zh-CN": "Chinese", "en-US": "English", "id-ID": "Indonesian" } as const;

type Voice = { state: "idle" } | { state: "live"; session: LiveDictation } | { state: "recording"; recorder: ClipRecorder } | { state: "transcribing" };

/** Text, image and voice input. Enter sends; Shift+Enter adds a line; an
 * active input-method composition (pinyin typing) never sends. */
export function TutorComposer({ disabled, onFiles }: { disabled: boolean; onFiles?: (register: (files: FileList | File[]) => void) => void }) {
  const t = useT();
  const { send, stop, status, prefs, activeCredential, open } = useTutor();
  const [text, setText] = useState("");
  const [images, setImages] = useState<ImagePart[]>([]);
  const [problem, setProblem] = useState("");
  const [voice, setVoice] = useState<Voice>({ state: "idle" });
  const [interim, setInterim] = useState("");
  // Set when the browser's speech service cannot be reached; voice then records a clip for the provider instead.
  const [liveUnreachable, setLiveUnreachable] = useState(false);
  const base = useRef("");
  const input = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const streaming = status === "streaming";

  useEffect(() => {
    if (open) input.current?.focus({ preventScroll: true });
  }, [open]);

  async function addFiles(files: FileList | File[]) {
    setProblem("");
    const list = [...files].filter((file) => file.type.startsWith("image/"));
    if (!list.length) return;
    const room = limits.imagesPerMessage - images.length;
    if (room <= 0) {
      setProblem(t("Attach up to {count} images per message.", { count: limits.imagesPerMessage }));
      return;
    }
    const prepared: ImagePart[] = [];
    for (const file of list.slice(0, room)) {
      try {
        prepared.push(await prepareImage(file));
      } catch (error) {
        setProblem(error instanceof ImageInputError ? t(error.message) : t("The image could not be prepared."));
      }
    }
    if (list.length > room) setProblem(t("Attach up to {count} images per message.", { count: limits.imagesPerMessage }));
    setImages((current) => [...current, ...prepared].slice(0, limits.imagesPerMessage));
  }
  // Lets the panel forward dropped files here.
  const addRef = useRef(addFiles);
  useEffect(() => {
    addRef.current = addFiles;
  });
  useEffect(() => {
    onFiles?.((files) => void addRef.current(files));
  }, [onFiles]);

  function submit() {
    if (disabled || streaming) return;
    if (voice.state === "live") voice.session.stop();
    const message = (interim ? `${text}${interim}` : text).trim();
    if (!message && !images.length) return;
    void send(message, images);
    setText("");
    setInterim("");
    setImages([]);
    setProblem("");
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing && event.keyCode !== 229) {
      event.preventDefault();
      submit();
    }
  }

  function onPaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const files = [...event.clipboardData.files].filter((file) => file.type.startsWith("image/"));
    if (files.length) {
      event.preventDefault();
      void addFiles(files);
    }
  }

  const provider = activeCredential();
  const canTranscribe = !!provider && (provider.protocol === "openai-chat" || provider.protocol === "openai-responses");
  const live = typeof window !== "undefined" && canDictateLive() && !liveUnreachable && !isBraveBrowser();
  const voiceAvailable = live || (canTranscribe && typeof window !== "undefined" && canRecordAudio());

  async function toggleVoice() {
    setProblem("");
    if (voice.state === "live") {
      voice.session.stop();
      return;
    }
    if (voice.state === "recording") {
      setVoice({ state: "transcribing" });
      try {
        const clip = await voice.recorder.stop();
        const language = prefs.dictation === "zh-CN" ? "zh" : prefs.dictation === "id-ID" ? "id" : "en";
        const result = await transcribe(provider!.credential, clip.data, clip.mediaType, language);
        setText((current) => `${current}${current && !current.endsWith(" ") ? " " : ""}${result.text}`);
      } catch (error) {
        setProblem(error instanceof Error ? error.message : t("The recording could not be transcribed."));
      } finally {
        setVoice({ state: "idle" });
        input.current?.focus();
      }
      return;
    }
    if (voice.state !== "idle") return;
    if (live) {
      base.current = text && !text.endsWith(" ") && prefs.dictation !== "zh-CN" ? `${text} ` : text;
      try {
        const session = startLiveDictation(prefs.dictation, {
          onText: (final, pending) => {
            setText(base.current + final);
            setInterim(pending);
          },
          onEnd: () => {
            setInterim((pending) => {
              if (pending) setText((current) => current + pending);
              return "";
            });
            setVoice({ state: "idle" });
          },
          onError: (message, code) => {
            if (code !== "network") {
              setProblem(t(message));
              return;
            }
            // "network" means the browser's speech service is unreachable, which can happen even with the mic allowed
            // (for example, Chromium builds without a speech service key). Record a clip instead when the provider can transcribe it.
            setLiveUnreachable(true);
            setProblem(canTranscribe ? t("The browser's speech service is unreachable. Press the mic again to record and transcribe with your provider.") : t(message));
          },
        });
        setVoice({ state: "live", session });
      } catch {
        setProblem(t("Speech recognition could not start in this browser."));
      }
      return;
    }
    try {
      setVoice({ state: "recording", recorder: await startClipRecorder() });
    } catch {
      setProblem(t("Microphone access is blocked. Allow it in the browser's site settings."));
    }
  }

  useEffect(
    () => () => {
      if (voice.state === "live") voice.session.cancel();
      if (voice.state === "recording") voice.recorder.cancel();
    },
    [voice],
  );

  const listening = voice.state === "live" || voice.state === "recording";
  const shown = interim ? `${text}${interim}` : text;
  return (
    <div className="border-t border-border bg-surface px-3 pt-2.5 pb-3">
      {images.length ? (
        <ul className="m-0 mb-2 flex list-none flex-wrap gap-2 p-0" aria-label={t("Attached images")}>
          {images.map((image, index) => (
            <li key={index} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imageSrc(image)} alt={t("Attached image {number}", { number: index + 1 })} className="size-16 rounded-[8px] border border-border object-cover" />
              <Button
                variant="secondary"
                size="icon"
                className="tutor-chip-remove"
                aria-label={t("Remove image {number}", { number: index + 1 })}
                onClick={() => setImages((current) => current.filter((_, position) => position !== index))}
              >
                <X aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      {problem ? (
        <p className="mt-0 mb-2 text-(length:--type-label) text-error-text" role="alert">
          {problem}
        </p>
      ) : null}
      <div className="tutor-field rounded-(--radius) border border-control-border bg-surface" data-listening={listening || undefined}>
        <Textarea
          ref={input}
          className="tutor-input"
          rows={1}
          value={shown}
          placeholder={listening ? t("Listening…") : t("Ask about Chinese, or paste homework")}
          aria-label={t("Message the tutor")}
          disabled={disabled}
          onChange={(event) => {
            setText(event.target.value);
            setInterim("");
          }}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
        />
        <div className="flex items-center gap-1 px-1.5 pb-1.5">
          <Input
            ref={fileInput}
            type="file"
            accept={acceptedImageTypes.join(",")}
            multiple
            hidden
            tabIndex={-1}
            aria-hidden="true"
            onChange={(event) => {
              if (event.target.files) void addFiles(event.target.files);
              event.target.value = "";
            }}
          />
          <Button
            variant="ghost"
            size="icon"
            className="tutor-tool"
            aria-label={t("Attach images")}
            disabled={disabled || images.length >= limits.imagesPerMessage}
            onClick={() => fileInput.current?.click()}
          >
            <ImagePlus aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="tutor-tool"
            data-active={listening || undefined}
            aria-pressed={listening}
            aria-label={listening ? t("Stop voice input") : t("Voice input")}
            title={voiceAvailable ? undefined : t("Voice input needs speech recognition in this browser or an OpenAI-compatible provider.")}
            disabled={disabled || !voiceAvailable || voice.state === "transcribing"}
            onClick={() => void toggleVoice()}
          >
            {voice.state === "transcribing" ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : <Mic aria-hidden="true" />}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="tutor-tool tutor-lang"
            aria-label={t("Voice language: {language}. Change", { language: t(languageName[prefs.dictation]) })}
            disabled={disabled || listening}
            onClick={() => writePrefs({ dictation: languageCycle[prefs.dictation] })}
          >
            <span lang={prefs.dictation === "zh-CN" ? "zh-Hans" : undefined}>{languageShort[prefs.dictation]}</span>
          </Button>
          {streaming ? (
            <Button size="icon" className="tutor-send ml-auto" aria-label={t("Stop reply")} onClick={stop}>
              <Square aria-hidden="true" className="fill-current" />
            </Button>
          ) : (
            <Button
              size="icon"
              className="tutor-send ml-auto"
              aria-label={t("Send")}
              disabled={disabled || (!shown.trim() && !images.length)}
              onClick={submit}
            >
              <ArrowUp aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
