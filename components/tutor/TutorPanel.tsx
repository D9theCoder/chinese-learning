"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { DragEvent, PointerEvent as ReactPointerEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CloseIcon, ComposeIcon, GripIcon, PanelIcon, PipIcon, QuoteIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/LanguageProvider";
import { clampRect, writePrefs, type PanelRect } from "@/lib/tutor/prefs";
import { cn } from "cn";
import { ModelPicker } from "./ModelPicker";
import { ThreadHistory } from "./ThreadHistory";
import { TutorComposer } from "./TutorComposer";
import { TutorMessages } from "./TutorMessages";
import { useTutor } from "./TutorProvider";

const headerButtonClass = "tutor-head-button";

function useMedia(query: string) {
  return useSyncExternalStore(
    (listener) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", listener);
      return () => media.removeEventListener("change", listener);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

function defaultRect(): PanelRect {
  const width = Math.min(440, window.innerWidth - 48);
  const height = Math.min(680, window.innerHeight - 112);
  return { width, height, x: window.innerWidth - width - 24, y: window.innerHeight - height - 24 };
}

type Suggestion = { label: string; prompt: string };
function suggestionsFor(path: string): Suggestion[] {
  const study = /^\/(lessons|appendices|express)\b/.test(path);
  return [
    ...(study
      ? [
          { label: "Explain this page's grammar", prompt: "Explain the key grammar on the page I'm studying, with two new example sentences for each point." },
          { label: "Quiz me on this page", prompt: "Quiz me on the vocabulary from the page I'm studying. Ask one question at a time and wait for my answer." },
        ]
      : []),
    { label: "Help with my homework", prompt: "I need help with my Chinese homework. Ask me to paste the exercise or attach a photo, then guide me through it." },
    { label: "Correct my Chinese", prompt: "I'll write a few sentences in Chinese. Correct them, show each change, and explain why." },
    { label: "了 or 过?", prompt: "When do I use 了 and when do I use 过? Give short examples with pinyin." },
    { label: "Drill my tones", prompt: "Give me a five-minute tone drill with common two-syllable words, then test me." },
  ].slice(0, 4);
}

function Welcome() {
  const t = useT();
  const { send } = useTutor();
  const path = usePathname() ?? "/";
  return (
    <div className="tutor-scroll min-h-0 flex-1 overflow-y-auto px-5 pt-6 pb-3">
      <p className="m-0 text-(length:--type-chinese) leading-tight text-foreground" lang="zh-Hans">
        你好！
      </p>
      <p className="mt-1.5 mb-5 max-w-[34ch] text-muted-foreground">
        {t("I help with Chinese: homework, grammar, characters, pronunciation and practice. Ask in English, Indonesian or Chinese.")}
      </p>
      <ul className="m-0 grid list-none gap-2 p-0">
        {suggestionsFor(path).map((suggestion) => (
          <li key={suggestion.label}>
            <Button variant="outline" className="tutor-suggestion" onClick={() => void send(t(suggestion.prompt), [])}>
              {t(suggestion.label)}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Connect() {
  const t = useT();
  const { setOpen } = useTutor();
  return (
    <div className="flex min-h-0 flex-1 flex-col justify-center px-6 py-8">
      <p className="m-0 text-(length:--type-chinese) leading-tight" lang="zh-Hans">
        先连接模型
      </p>
      <h2 className="mt-2 mb-2 text-(length:--type-section)">{t("Connect a model to start")}</h2>
      <p className="mt-0 mb-5 text-muted-foreground">
        {t("Add an API key for OpenAI, Anthropic or a compatible endpoint, or sign in with ChatGPT. Keys are encrypted on the app server and never shown again.")}
      </p>
      <Button asChild className="self-start">
        <Link href="/settings?section=tutor" onClick={() => setOpen(false)}>
          {t("Set up the tutor")}
        </Link>
      </Button>
    </div>
  );
}

function ContextChip() {
  const t = useT();
  const { selection, clearSelection, thread } = useTutor();
  if (!selection || thread?.messages.length) return null;
  return (
    <div className="flex items-start gap-2 border-b border-border bg-info px-3 py-2 text-(length:--type-label) text-info-text">
      <QuoteIcon aria-hidden="true" className="mt-0.5 size-4 flex-none" />
      <p className="m-0 line-clamp-2 min-w-0 flex-1">
        <span className="font-semibold">{t("Asking about:")}</span> {selection}
      </p>
      <Button variant="ghost" size="icon" className="tutor-tool -my-2.5 -mr-2 text-info-text!" aria-label={t("Don't include the selected text")} onClick={clearSelection}>
        <CloseIcon aria-hidden="true" />
      </Button>
    </div>
  );
}

/** A non-modal study companion. Desktop: a movable, resizable window or a
 * docked side column that narrows the page instead of covering it. Phone: a
 * bottom sheet above the navigation. */
export function TutorPanel({ onClose }: { onClose(): void }) {
  const t = useT();
  const { prefs, providers, options, thread, newThread, status } = useTutor();
  const desktop = useMedia("(min-width: 760px)");
  const wide = useMedia("(min-width: 1040px)");
  const docked = wide && prefs.mode === "dock";
  const floating = desktop && !docked;
  const [movedRect, setRect] = useState<PanelRect | null>(null);
  // Until the learner moves it, the window opens where it was last left.
  const rect = floating ? (movedRect ?? clampRect(prefs.rect ?? defaultRect(), { width: window.innerWidth, height: window.innerHeight })) : null;
  const panel = useRef<HTMLElement>(null);
  const gesture = useRef<{ kind: "move" | "resize"; startX: number; startY: number; rect: PanelRect } | null>(null);
  const forward = useRef<((files: FileList | File[]) => void) | null>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!floating) return;
    const onResize = () => setRect((current) => (current ? clampRect(current, { width: window.innerWidth, height: window.innerHeight }) : null));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [floating]);

  useEffect(() => {
    const root = document.documentElement;
    if (docked) root.dataset.tutorDocked = "";
    else delete root.dataset.tutorDocked;
    return () => {
      delete root.dataset.tutorDocked;
    };
  }, [docked]);

  const startGesture = (kind: "move" | "resize", event: ReactPointerEvent<HTMLElement>) => {
    if (!floating || !rect || event.button !== 0) return;
    if (kind === "move" && (event.target as HTMLElement).closest("button, a, [data-slot='select-trigger']")) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = { kind, startX: event.clientX, startY: event.clientY, rect };
  };
  const moveGesture = (event: ReactPointerEvent<HTMLElement>) => {
    const active = gesture.current;
    if (!active) return;
    const dx = event.clientX - active.startX;
    const dy = event.clientY - active.startY;
    const viewport = { width: window.innerWidth, height: window.innerHeight };
    const next =
      active.kind === "move"
        ? { ...active.rect, x: active.rect.x + dx, y: active.rect.y + dy }
        : {
            x: active.rect.x + Math.min(dx, active.rect.width - 340),
            y: active.rect.y + Math.min(dy, active.rect.height - 420),
            width: active.rect.width - dx,
            height: active.rect.height - dy,
          };
    setRect(clampRect(next, viewport));
  };
  const endGesture = () => {
    if (!gesture.current) return;
    gesture.current = null;
    if (movedRect) writePrefs({ rect: movedRect });
  };
  const nudge = (dx: number, dy: number, resize: boolean) => {
    if (!rect) return;
    const next = resize
      ? { ...rect, x: rect.x - dx, y: rect.y - dy, width: rect.width + dx, height: rect.height + dy }
      : { ...rect, x: rect.x + dx, y: rect.y + dy };
    const clamped = clampRect(next, { width: window.innerWidth, height: window.innerHeight });
    setRect(clamped);
    writePrefs({ rect: clamped });
  };

  const registerFiles = useCallback((register: (files: FileList | File[]) => void) => {
    forward.current = register;
  }, []);
  const onDrop = (event: DragEvent<HTMLElement>) => {
    if (!event.dataTransfer.files.length) return;
    event.preventDefault();
    setDragging(false);
    forward.current?.(event.dataTransfer.files);
  };

  const connected = providers === undefined ? null : options.length > 0;
  const style = floating && rect ? { left: rect.x, top: rect.y, width: rect.width, height: rect.height } : undefined;

  return (
    <aside
      ref={panel}
      data-tutor-panel=""
      data-layout={floating ? "float" : docked ? "dock" : "sheet"}
      aria-label={t("Chinese tutor")}
      className={cn(
        "tutor-panel fixed z-40 flex flex-col overflow-hidden border border-control-border bg-surface text-foreground",
        floating && "rounded-(--radius)",
        docked && "top-0 right-0 bottom-0 w-[400px] border-y-0 border-r-0",
        !desktop && "inset-x-0 bottom-0 h-[min(88dvh,760px)] rounded-t-(--radius) border-x-0 border-b-0",
      )}
      style={style}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !event.defaultPrevented) {
          event.preventDefault();
          onClose();
        }
      }}
      onDragOver={(event) => {
        if ([...event.dataTransfer.types].includes("Files")) {
          event.preventDefault();
          setDragging(true);
        }
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false);
      }}
      onDrop={onDrop}
    >
      <header
        className={cn(
          "tutor-head flex min-h-[60px] flex-none items-center gap-1 bg-night py-2 pr-2 pl-3.5 text-on-night",
          floating && "cursor-grab active:cursor-grabbing",
          // The docked band continues the app header, so it takes the header's height.
          docked && "h-[var(--chrome-top,76px)]",
        )}
        onPointerDown={(event) => startGesture("move", event)}
        onPointerMove={moveGesture}
        onPointerUp={endGesture}
        onPointerCancel={endGesture}
      >
        <span className="tutor-seal mr-2 grid size-[34px] flex-none place-items-center" lang="zh-Hans" aria-hidden="true">
          问
        </span>
        <div className="mr-auto min-w-0">
          <h2 className="m-0 truncate text-(length:--type-subheading) leading-tight text-on-night">{t("Tutor")}</h2>
          <p className="m-0 truncate text-(length:--type-micro) text-on-night-muted">
            {thread ? thread.title : t("Chinese study and homework help")}
          </p>
        </div>
        <ThreadHistory triggerClass={headerButtonClass} />
        <Button variant="ghost" size="icon" className={headerButtonClass} aria-label={t("New chat")} disabled={!thread && status === "idle"} onClick={newThread}>
          <ComposeIcon aria-hidden="true" />
        </Button>
        {wide ? (
          <Button
            variant="ghost"
            size="icon"
            className={headerButtonClass}
            aria-label={docked ? t("Float the tutor window") : t("Dock the tutor beside the page")}
            onClick={() => writePrefs({ mode: docked ? "float" : "dock" })}
          >
            {docked ? <PipIcon aria-hidden="true" /> : <PanelIcon aria-hidden="true" />}
          </Button>
        ) : null}
        <Button variant="ghost" size="icon" className={headerButtonClass} aria-label={t("Close the tutor")} onClick={onClose}>
          <CloseIcon aria-hidden="true" />
        </Button>
      </header>
      {connected === false ? (
        <Connect />
      ) : (
        <>
          <ModelPicker />
          <ContextChip />
          {thread?.messages.length ? <TutorMessages /> : <Welcome />}
          <TutorComposer disabled={!connected} onFiles={registerFiles} />
        </>
      )}
      {floating ? (
        <Button
          variant="ghost"
          size="icon"
          className="tutor-resize"
          aria-label={t("Resize the tutor window. Use arrow keys")}
          onPointerDown={(event) => startGesture("resize", event)}
          onPointerMove={moveGesture}
          onPointerUp={endGesture}
          onPointerCancel={endGesture}
          onKeyDown={(event) => {
            const step = event.shiftKey ? 48 : 16;
            const map: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
            const delta = map[event.key];
            if (delta) {
              event.preventDefault();
              nudge(delta[0], delta[1], true);
            }
          }}
        >
          <GripIcon aria-hidden="true" />
        </Button>
      ) : null}
      {dragging ? (
        <div className="tutor-drop pointer-events-none absolute inset-2 grid place-items-center rounded-(--radius) border-2 border-dashed border-primary bg-surface/90 font-semibold text-primary">
          {t("Drop images to attach")}
        </div>
      ) : null}
    </aside>
  );
}
