"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { usePathname } from "next/navigation";
import { streamTutor } from "@/lib/tutor/client";
import { defaultPrefs, readPrefs, subscribePrefs, writePrefs, type TutorPrefs } from "@/lib/tutor/prefs";
import {
  newId,
  saveThread,
  shownModels,
  threadTitle,
  tutorDb,
  type TutorMessage,
  type TutorProvider as StoredProvider,
  type TutorThread,
} from "@/lib/tutor/store.client";
import { effortsFor, type Effort, type ImagePart, type StudyContext, type WireMessage } from "@/lib/tutor/types";

export type ModelOption = { key: string; providerId: string; model: string; label: string; providerLabel: string; efforts: Effort[] };

type Status = "idle" | "streaming";

type TutorContextValue = {
  open: boolean;
  setOpen(open: boolean): void;
  toggle(): void;
  prefs: TutorPrefs;
  providers: StoredProvider[] | undefined;
  options: ModelOption[];
  selected: ModelOption | null;
  selectModel(key: string): void;
  /** The level the next message uses: the saved choice when the model offers it, otherwise auto. */
  effort: Effort;
  setEffort(effort: Effort): void;
  thread: TutorThread | null;
  threads: TutorThread[] | undefined;
  live: TutorMessage | null;
  status: Status;
  selection: string;
  clearSelection(): void;
  send(text: string, images: ImagePart[]): Promise<void>;
  retry(): Promise<void>;
  stop(): void;
  newThread(): void;
  openThread(id: string): void;
  deleteThread(id: string): Promise<void>;
  activeCredential(): StoredProvider | null;
};

const TutorContext = createContext<TutorContextValue | null>(null);

export function useTutor() {
  const value = useContext(TutorContext);
  if (!value) throw new Error("useTutor must be used inside TutorProvider");
  return value;
}

export function modelOptions(providers: StoredProvider[] | undefined): ModelOption[] {
  return (providers ?? []).flatMap((provider) =>
    shownModels(provider).map((model) => {
      const info = provider.models.find((item) => item.id === model);
      return {
        key: `${provider.id}::${model}`,
        providerId: provider.id,
        model,
        label: info?.label ?? model,
        providerLabel: provider.label,
        efforts: effortsFor(provider.protocol, info),
      };
    }),
  );
}

/** Builds the wire history. Providers require turns to alternate between the
 * learner and the model, so consecutive turns from one role are merged. */
export function toWire(messages: TutorMessage[]): WireMessage[] {
  const wire: WireMessage[] = [];
  for (const message of messages) {
    const parts = message.parts.filter((part) => part.type === "image" || part.text.trim());
    if (!parts.length) continue;
    const previous = wire[wire.length - 1];
    if (previous && previous.role === message.role) {
      previous.parts.push(...parts);
    } else {
      wire.push({ role: message.role, parts: [...parts] });
    }
  }
  while (wire.length && wire[0].role !== "user") wire.shift();
  return wire;
}

function readSelection(): string {
  try {
    const selection = window.getSelection();
    const anchor = selection?.anchorNode;
    const element = anchor instanceof Element ? anchor : anchor?.parentElement;
    if (!selection || element?.closest("[data-tutor-panel]")) return "";
    return selection.toString().trim().slice(0, 1200);
  } catch {
    return "";
  }
}

/** `disabled` (Express world screens) closes the tutor and ignores its shortcut. */
export function TutorProvider({ children, disabled = false }: { children: ReactNode; disabled?: boolean }) {
  const prefs = useSyncExternalStore(subscribePrefs, readPrefs, () => defaultPrefs);
  const providers = useLiveQuery(() => tutorDb.providers.orderBy("createdAt").toArray());
  const threads = useLiveQuery(() => tutorDb.threads.orderBy("updatedAt").reverse().toArray());
  const pathname = usePathname();
  const [openState, setOpenState] = useState(false);
  // A disabled tutor (a world screen) closes, so it does not reopen when the learner leaves.
  if (disabled && openState) setOpenState(false);
  const open = openState && !disabled;
  const [threadId, setThreadId] = useState<string | null>(null);
  const [live, setLive] = useState<TutorMessage | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [selection, setSelection] = useState("");
  const controller = useRef<AbortController | null>(null);
  const thread = useMemo(() => threads?.find((item) => item.id === threadId) ?? null, [threads, threadId]);

  const options = useMemo(() => modelOptions(providers), [providers]);
  const selected = useMemo(
    () =>
      options.find((option) => option.providerId === prefs.providerId && option.model === prefs.model) ??
      options[0] ??
      null,
    [options, prefs.providerId, prefs.model],
  );
  const effort: Effort = selected?.efforts.includes(prefs.effort) ? prefs.effort : "auto";

  const setOpen = useCallback((next: boolean) => {
    if (next) setSelection(readSelection());
    setOpenState(next);
  }, []);
  const toggle = useCallback(() => setOpen(!open), [open, setOpen]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!disabled && (event.ctrlKey || event.metaKey) && event.key === "/") {
        event.preventDefault();
        setOpen(!open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen, disabled]);


  useEffect(() => () => controller.current?.abort(), []);

  const activeCredential = useCallback(
    () => providers?.find((provider) => provider.id === selected?.providerId) ?? null,
    [providers, selected],
  );

  const run = useCallback(
    async (base: TutorThread, history: TutorMessage[]) => {
      const provider = providers?.find((item) => item.id === selected?.providerId);
      if (!provider || !selected) return;
      const assistant: TutorMessage = {
        id: newId(),
        role: "assistant",
        parts: [{ type: "text", text: "" }],
        reasoning: { raw: "", summary: "" },
        model: selected.model,
        providerId: provider.id,
        createdAt: new Date().toISOString(),
      };
      const abort = new AbortController();
      controller.current = abort;
      setStatus("streaming");
      setLive(assistant);
      const started = performance.now();
      let text = "";
      let raw = "";
      let summary = "";
      let reasoningEnd: number | undefined;
      let reasoningTokens: number | undefined;
      const notices: string[] = [];
      let error: string | undefined;
      let frame = 0;
      const flush = () => {
        frame = 0;
        setLive({
          ...assistant,
          parts: [{ type: "text", text }],
          reasoning: { raw, summary },
          notices: notices.length ? [...notices] : undefined,
          error,
          reasoningMs: reasoningEnd !== undefined ? reasoningEnd - started : undefined,
        });
      };
      const schedule = () => {
        if (!frame) frame = requestAnimationFrame(flush);
      };
      const context: StudyContext | undefined = prefs.shareContext
        ? {
            path: pathname ?? undefined,
            title: typeof document !== "undefined" ? document.title.slice(0, 300) : undefined,
            selection: selection || undefined,
          }
        : selection
          ? { selection }
          : undefined;
      try {
        for await (const event of streamTutor(
          { credential: provider.credential, model: selected.model, effort, messages: toWire(history), context },
          abort.signal,
        )) {
          if (event.type === "text") {
            reasoningEnd ??= performance.now();
            text += event.delta;
          } else if (event.type === "reasoning") {
            if (event.kind === "raw") raw += event.delta;
            else summary += event.delta;
          } else if (event.type === "notice") {
            notices.push(event.message);
          } else if (event.type === "error") {
            error = event.message;
          } else if (event.type === "usage") {
            reasoningTokens = event.reasoningTokens ?? reasoningTokens;
          } else if (event.type === "credential") {
            await tutorDb.providers.update(provider.id, { credential: event.credential });
          }
          schedule();
        }
      } finally {
        if (frame) cancelAnimationFrame(frame);
        const reasoned = Boolean(raw || summary || reasoningTokens);
        const finished: TutorMessage = {
          ...assistant,
          parts: [{ type: "text", text }],
          reasoning: reasoned ? { raw, summary } : undefined,
          reasoningTokens,
          notices: notices.length ? notices : undefined,
          error: !text && !error && !abort.signal.aborted ? "The model returned an empty reply. Retry or choose another model." : error,
          stopped: abort.signal.aborted || undefined,
          durationMs: performance.now() - started,
          reasoningMs: reasoned ? (reasoningEnd ?? performance.now()) - started : undefined,
        };
        try {
          await saveThread({ ...base, messages: [...history, finished], updatedAt: new Date().toISOString() });
        } finally {
          controller.current = null;
          setLive(null);
          setStatus("idle");
        }
      }
    },
    [providers, selected, effort, prefs.shareContext, pathname, selection],
  );

  const send = useCallback(
    async (text: string, images: ImagePart[]) => {
      if (status === "streaming" || (!text.trim() && !images.length)) return;
      const now = new Date().toISOString();
      const user: TutorMessage = {
        id: newId(),
        role: "user",
        parts: [...images, ...(text.trim() ? [{ type: "text" as const, text: text.trim() }] : [])],
        createdAt: now,
      };
      const base: TutorThread = thread ?? { id: newId(), title: threadTitle(text), createdAt: now, updatedAt: now, messages: [] };
      const history = [...base.messages, user];
      await saveThread({ ...base, messages: history, updatedAt: now });
      setThreadId(base.id);
      await run(base, history);
    },
    [status, thread, run],
  );

  const retry = useCallback(async () => {
    if (!thread || status === "streaming") return;
    const messages = [...thread.messages];
    while (messages.length && messages[messages.length - 1].role === "assistant") messages.pop();
    if (!messages.length) return;
    await run(thread, messages);
  }, [thread, status, run]);

  const stop = useCallback(() => controller.current?.abort(), []);
  const newThread = useCallback(() => {
    controller.current?.abort();
    setThreadId(null);
    setSelection("");
  }, []);
  const openThread = useCallback((id: string) => {
    controller.current?.abort();
    setThreadId(id);
  }, []);
  const deleteThread = useCallback(
    async (id: string) => {
      if (id === threadId) newThread();
      await tutorDb.threads.delete(id);
    },
    [threadId, newThread],
  );

  const value: TutorContextValue = {
    open,
    setOpen,
    toggle,
    prefs,
    providers,
    options,
    selected,
    selectModel: (key) => {
      const option = options.find((item) => item.key === key);
      if (option) writePrefs({ providerId: option.providerId, model: option.model });
    },
    effort,
    setEffort: (next) => writePrefs({ effort: next }),
    thread,
    threads,
    live,
    status,
    selection,
    clearSelection: () => setSelection(""),
    send,
    retry,
    stop,
    newThread,
    openThread,
    deleteThread,
    activeCredential,
  };
  return <TutorContext.Provider value={value}>{children}</TutorContext.Provider>;
}
