"use client";
import { useEffect, useRef, useState } from "react";
import type { ClipboardEvent, KeyboardEvent } from "react";
import { ArrowUpIcon, CloseIcon, ImagePlusIcon, StopIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useT } from "@/lib/i18n/LanguageProvider";
import { acceptedImageTypes, ImageInputError, imageSrc, prepareImage } from "@/lib/tutor/images.client";
import { limits, type ImagePart } from "@/lib/tutor/types";
import { useTutor } from "./TutorProvider";

/** Text and image input. Enter sends; Shift+Enter adds a line; an
 * active input-method composition (pinyin typing) never sends. */
export function TutorComposer({ disabled, onFiles }: { disabled: boolean; onFiles?: (register: (files: FileList | File[]) => void) => void }) {
  const t = useT();
  const { send, stop, status, open } = useTutor();
  const [text, setText] = useState("");
  const [images, setImages] = useState<ImagePart[]>([]);
  const [problem, setProblem] = useState("");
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
    const message = text.trim();
    if (!message && !images.length) return;
    void send(message, images);
    setText("");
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

  const shown = text;
  return (
    <div className="border-t border-border bg-surface px-3 pt-2.5 pb-3">
      {images.length ? (
        <ul className="m-0 mb-2 flex list-none flex-wrap gap-2 p-0" aria-label={t("Attached images")}>
          {images.map((image, index) => (
            <li key={index} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imageSrc(image)} alt={t("Attached image {number}", { number: index + 1 })} className="size-16 rounded-(--radius-control) border border-border object-cover" />
              <Button
                variant="secondary"
                size="icon"
                className="tutor-chip-remove"
                aria-label={t("Remove image {number}", { number: index + 1 })}
                onClick={() => setImages((current) => current.filter((_, position) => position !== index))}
              >
                <CloseIcon aria-hidden="true" />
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
      <div className="tutor-field rounded-(--radius) border border-control-border bg-surface">
        <Textarea
          ref={input}
          className="tutor-input"
          rows={1}
          value={shown}
          placeholder={t("Ask about Chinese, or paste homework")}
          aria-label={t("Message the tutor")}
          disabled={disabled}
          onChange={(event) => {
            setText(event.target.value);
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
            <ImagePlusIcon aria-hidden="true" />
          </Button>
          {streaming ? (
            <Button size="icon" className="tutor-send ml-auto" aria-label={t("Stop reply")} onClick={stop}>
              <StopIcon aria-hidden="true" className="fill-current" />
            </Button>
          ) : (
            <Button
              size="icon"
              className="tutor-send ml-auto"
              aria-label={t("Send")}
              disabled={disabled || (!shown.trim() && !images.length)}
              onClick={submit}
            >
              <ArrowUpIcon aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
