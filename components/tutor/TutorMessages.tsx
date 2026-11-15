"use client";
import { textOf } from "@/lib/tutor/types";
import { useEffect, useRef, useState } from "react";
import { CheckIcon, CopyIcon, RestartIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { StudyAlert } from "@/components/ui/study-alert";
import { useT } from "@/lib/i18n/LanguageProvider";
import { imageSrc } from "@/lib/tutor/images.client";
import type { TutorMessage } from "@/lib/tutor/store.client";
import { ReasoningTrace } from "./ReasoningTrace";
import { TutorMarkdown } from "./TutorMarkdown";
import { useTutor } from "./TutorProvider";

const toolButtonClass = "tutor-tool text-muted-foreground!";

function CopyButton({ text }: { text: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="ghost"
      size="icon"
      className={toolButtonClass}
      aria-label={copied ? t("Copied") : t("Copy reply")}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        } catch {
          setCopied(false);
        }
      }}
    >
      {copied ? <CheckIcon aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}
    </Button>
  );
}

function UserMessage({ message }: { message: TutorMessage }) {
  const t = useT();
  const images = message.parts.filter((part) => part.type === "image");
  const text = textOf(message);
  return (
    <li className="tutor-in flex flex-col items-end gap-1.5 pl-10">
      {images.length ? (
        <div className="flex flex-wrap justify-end gap-1.5">
          {images.map((image, index) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={index}
              src={imageSrc(image)}
              alt={t("Attached image {number}", { number: index + 1 })}
              className="size-24 rounded-(--radius-control) border border-border object-cover"
            />
          ))}
        </div>
      ) : null}
      {text ? (
        <div className="max-w-full rounded-(--radius) rounded-br-(--radius-control) bg-night px-3.5 py-2.5 whitespace-pre-wrap text-on-night">{text}</div>
      ) : null}
    </li>
  );
}

function AssistantMessage({ message, streaming, last }: { message: TutorMessage; streaming: boolean; last: boolean }) {
  const t = useT();
  const { retry, status } = useTutor();
  const text = textOf(message);
  const thinking = streaming && !text;
  const reasoningSeconds = message.reasoningMs !== undefined ? message.reasoningMs / 1000 : undefined;
  return (
    <li className="tutor-in flex flex-col" aria-busy={streaming || undefined}>
      <ReasoningTrace trace={message.reasoning} thinking={thinking} seconds={reasoningSeconds} tokens={message.reasoningTokens} />
      {text ? (
        <div data-streaming={streaming || undefined} className="tutor-answer">
          <TutorMarkdown text={text} />
        </div>
      ) : streaming && !message.reasoning?.raw && !message.reasoning?.summary ? (
        <p className="tutor-waiting m-0 flex items-center gap-2 text-muted-foreground" role="status">
          <span className="tutor-ink" aria-hidden="true" />
          {t("Writing…")}
        </p>
      ) : null}
      {message.notices?.map((notice) => (
        <p key={notice} className="mt-2 mb-0 text-(length:--type-label) text-warning-text">
          {t(notice)}
        </p>
      ))}
      {message.stopped ? <p className="mt-2 mb-0 text-(length:--type-label) text-muted-foreground">{t("Stopped.")}</p> : null}
      {message.error ? (
        <StudyAlert variant="error" className="my-2!">
          {t(message.error)}
        </StudyAlert>
      ) : null}
      {!streaming ? (
        <div className="-ml-2.5 flex items-center gap-0.5">
          {text ? <CopyButton text={text} /> : null}
          {last ? (
            <Button variant="ghost" size="icon" className={toolButtonClass} aria-label={t("Retry")} disabled={status === "streaming"} onClick={() => void retry()}>
              <RestartIcon aria-hidden="true" />
            </Button>
          ) : null}
          {message.model ? <span className="ml-1 truncate text-(length:--type-micro) text-muted-foreground">{message.model}</span> : null}
        </div>
      ) : null}
    </li>
  );
}

/** The conversation log. Follows new output while the learner is at the
 * bottom and stops following once they scroll up to reread. */
export function TutorMessages() {
  const t = useT();
  const { thread, live, status } = useTutor();
  const scroller = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  const messages = thread?.messages ?? [];
  const liveText = live ? textOf(live) + (live.reasoning?.raw ?? "") + (live.reasoning?.summary ?? "") : "";
  useEffect(() => {
    const element = scroller.current;
    if (element && pinned.current) element.scrollTop = element.scrollHeight;
  }, [messages.length, liveText.length, live?.error]);
  useEffect(() => {
    pinned.current = true;
  }, [thread?.id]);
  const lastAssistant = [...messages].reverse().find((message) => message.role === "assistant");
  return (
    <div
      ref={scroller}
      className="tutor-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-4 pb-2"
      onScroll={(event) => {
        const element = event.currentTarget;
        pinned.current = element.scrollHeight - element.scrollTop - element.clientHeight < 48;
      }}
    >
      <ol className="m-0 flex list-none flex-col gap-5 p-0" aria-label={t("Conversation")} aria-live="off">
        {messages.map((message) =>
          message.role === "user" ? (
            <UserMessage key={message.id} message={message} />
          ) : (
            <AssistantMessage key={message.id} message={message} streaming={false} last={!live && message === lastAssistant} />
          ),
        )}
        {live ? <AssistantMessage message={live} streaming={status === "streaming"} last /> : null}
      </ol>
      <p className="sr-only" aria-live="polite">
        {status === "streaming" ? t("The tutor is replying.") : lastAssistant ? textOf(lastAssistant) : ""}
      </p>
    </div>
  );
}
