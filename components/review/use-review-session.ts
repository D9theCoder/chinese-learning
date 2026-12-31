"use client";
import { useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Rating } from "ts-fsrs";
import { db, type ReviewCard, type ReviewSession } from "@/lib/storage/db.client";
import { rateCard } from "@/lib/review/fsrs";
import { REVIEW_ROUND_CAP } from "@/lib/review/auto-queue";
import { summarizeReviewCards } from "@/lib/review/summary";
import { useStudyDestination } from "@/lib/navigation/use-study-destination";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { userMessage } from "@/lib/errors";

/** How long the rated word stays, so its new ink is seen (review.css draws it in 200ms). */
const INK_HOLD = 240;
const prefersReducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

const reviewHref = (kind: ReviewSession["kind"], mode: string) => `/review?kind=${kind}&mode=${mode}`;

/** Confirmations are named literals so the i18n scanner sees every key; they are translated when shown. */
export const reviewNotices = {
  rating: "Rating saved.",
  started: "New round started.",
  undone: "Rating undone. The card has its earlier schedule again.",
  paused: "Card paused. It stays out of review until you resume it in Deck.",
  resumed: "Card resumed. It keeps its schedule.",
} as const;

/** Review queue, rating writes, session start/undo and the derived hero state. */
export function useReviewSession({
  initialKind,
  initialWritingMode = "guided",
}: { initialKind?: ReviewSession["kind"]; initialWritingMode?: "guided" | "recall" } = {}) {
  const { t, language } = useLanguage();
  const [now, setNow] = useState(() => Date.now());
  const [attempt, setAttempt] = useState(0);
  const cards = useLiveQuery(async () => {
    try {
      return await db.reviewCards.toArray();
    } catch {
      return null;
    }
  }, [attempt]);
  const stored = useLiveQuery(async () => {
    try {
      return (await db.reviewSessions.get("current")) ?? null;
    } catch {
      return "unavailable" as const;
    }
  }, [attempt]);
  const logs = useLiveQuery(async () => {
    try {
      return await db.reviewLogs.orderBy("reviewedAt").reverse().limit(400).toArray();
    } catch {
      return null;
    }
  }, [attempt]);
  const sessionRef = useRef<HTMLDivElement>(null);
  const latestLog = useLiveQuery(async () => {
    try {
      return (await db.reviewLogs.orderBy("reviewedAt").last()) ?? null;
    } catch {
      return null;
    }
  }, [attempt]);
  const [kind, setKind] = useState<ReviewSession["kind"] | null>(initialKind ?? null);
  const [writingMode, setWritingMode] = useState<string>(initialWritingMode);
  const [busy, setBusy] = useState(false);
  const [inking, setInking] = useState<ReviewCard | null>(null);
  const [notice, setNotice] = useState<{ text: string; failed: boolean } | null>(null);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  const saved = stored && stored !== "unavailable" ? stored : null;
  const filter = kind ?? saved?.kind ?? "all";
  const scoped = cards?.filter((card) => filter === "all" || card.kind === filter) ?? [];
  const summary = cards ? summarizeReviewCards(scoped, now) : null;
  const session: ReviewSession =
    saved?.kind === filter && saved.cardIds.some((id) => cards?.some((card) => card.id === id))
      ? saved
      : {
          id: "current",
          cardIds: summary?.due.slice(0, REVIEW_ROUND_CAP).map((card) => card.id) ?? [],
          completedIds: [],
          kind: filter,
          updatedAt: "",
        };
  const dueById = new Map(summary?.due.map((card) => [card.id, card]));
  const current =
    inking ??
    session.cardIds
      .filter((id) => !session.completedIds.includes(id))
      .map((id) => dueById.get(id))
      .find(Boolean);
  const sessionDone = session.cardIds.length > 0 && !current;
  const reviewRoute = reviewHref(filter, writingMode);
  const destinationError = useStudyDestination(
    cards && current
      ? { id: "review", href: reviewRoute, label: t("Vocabulary review"), itemId: current.sourceItemId }
      : null,
  );
  function changeFilter(value: ReviewSession["kind"]) {
    setKind(value);
    window.history.replaceState(null, "", reviewHref(value, writingMode));
  }
  function changeWritingMode(value: string) {
    setWritingMode(value);
    window.history.replaceState(null, "", reviewHref(filter, value));
  }
  async function action(run: () => Promise<unknown>, success: string) {
    setBusy(true);
    try {
      await run();
      setNow(new Date().getTime());
      setNotice({ text: t(success), failed: false });
    } catch (error) {
      setNotice({
        text: t(userMessage(error) ?? "Your review change could not be saved. Check that this browser can save site data, then retry."),
        failed: true,
      });
    } finally {
      setBusy(false);
    }
  }
  /** Saves at once. `show` keeps the word on screen while its ink settles; a key press goes straight on. */
  async function rate(rating: Rating, show = false) {
    if (!current || rating === Rating.Manual) return false;
    setBusy(true);
    const hold = show && !prefersReducedMotion();
    if (hold) setInking(current);
    try {
      const [at] = await Promise.all([
        rateCard(current.id, rating, session, current, saved),
        hold ? new Promise((resolve) => setTimeout(resolve, INK_HOLD)) : null,
      ]);
      setNow(at);
      setNotice({ text: t(reviewNotices.rating), failed: false });
      return true;
    } catch (error) {
      setNotice({
        text: t(userMessage(error) ?? "Rating could not be saved. Check that this browser can save site data, then retry."),
        failed: true,
      });
      return false;
    } finally {
      setInking(null);
      setBusy(false);
    }
  }
  const startSession = () =>
    action(
      () =>
        db.reviewSessions.put({
          id: "current",
          cardIds: summary?.due.slice(0, REVIEW_ROUND_CAP).map((card) => card.id) ?? [],
          completedIds: [],
          kind: filter,
          updatedAt: new Date().toISOString(),
        }),
      reviewNotices.started,
    );
  const unreadable = cards === null || logs === null || stored === "unavailable";
  const heroState: "failed" | "loading" | "empty" | "due" | "caught-up" =
    unreadable
      ? "failed"
      : cards === undefined || stored === undefined
        ? "loading"
        : !scoped.length
          ? "empty"
          : summary?.due.length || inking
            ? "due"
            : "caught-up";
  function startRound() {
    if (current) goToCard();
    else void startSession().then(goToCard);
  }
  function goToCard() {
    const panel = sessionRef.current;
    panel?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
    panel?.querySelector<HTMLElement>("[data-review-primary]")?.focus({ preventScroll: true });
  }
  const hasWriting = Boolean(cards?.some((card) => card.kind === "writing"));
  return {
    t,
    language,
    now,
    setNow,
    setAttempt,
    cards,
    logs,
    latestLog,
    stored,
    sessionRef,
    writingMode,
    busy,
    notice,
    scoped,
    summary,
    session,
    current,
    sessionDone,
    filter,
    destinationError,
    changeFilter,
    changeWritingMode,
    action,
    rate,
    startSession,
    startRound,
    unreadable,
    heroState,
    hasWriting,
  };
}
