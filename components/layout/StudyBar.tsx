"use client";
import { useEffect, useRef, useState, type SubmitEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { Icon } from "@/components/layout/Icon";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Progress } from "@/components/ui/progress";
import { db } from "@/lib/storage/db.client";
import { summarizeReviewCards } from "@/lib/review/summary";
import { summarizePractice } from "@/lib/writing/practice-stats";
import { useUrlDraft } from "@/lib/navigation/use-url-draft";
import { isStudyPath, resumeStudyHref } from "@/lib/navigation/study-destination";
import { useLanguage, useT } from "@/lib/i18n/LanguageProvider";
import { loadBrowserSearch } from "@/lib/corpus/browser-search.client";
import { searchableAsYouType, typingPause } from "@/lib/corpus/search-language";
import { rememberSearch } from "@/lib/storage/recent-searches";
import { useAppPreferences } from "@/lib/storage/preferences";

/** True when a key press lands in a place that takes typed text. */
function typingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/u.test(target.tagName) || target.closest("[contenteditable='true'], [role='textbox']") !== null;
}

/**
 * The header's global search (from 760px). Submitting opens `/vocabulary?q=…`;
 * on the search page it drives that page's query in place. `/` focuses it from
 * anywhere outside a text field.
 */
export function HeaderSearch() {
  const t = useT();
  const { language } = useLanguage();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const onSearch = pathname === "/vocabulary";
  const urlTerm = onSearch ? (params.get("q") ?? "") : "";
  const { draft: term, setDraft: setTerm, willWrite } = useUrlDraft(urlTerm);
  const [instant, setInstant] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  /** Focus means a search is coming: have it on this device by the first letter. */
  const prepare = () => void loadBrowserSearch(language).then(() => setInstant(true), () => {});
  useEffect(() => {
    const focus = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey || typingTarget(event.target)) return;
      if (!field.current || field.current.offsetParent === null) return;
      event.preventDefault();
      field.current.focus();
      field.current.select();
    };
    window.addEventListener("keydown", focus);
    return () => window.removeEventListener("keydown", focus);
  }, []);
  function searchHref(value: string) {
    const next = new URLSearchParams(onSearch ? window.location.search : "");
    if (value.trim()) next.set("q", value.trim());
    else next.delete("q");
    next.delete("item");
    return `/vocabulary${next.size ? `?${next}` : ""}`;
  }
  // On the search page the results follow as you type, after a short pause.
  useEffect(() => {
    if (!onSearch || term.trim() === urlTerm.trim() || (term.trim() && !searchableAsYouType(term))) return;
    const timer = setTimeout(() => {
      willWrite(term.trim());
      window.history.replaceState(null, "", searchHref(term));
    }, typingPause(instant));
    return () => clearTimeout(timer);
    // searchHref reads the live URL; the effect only needs the typed term.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onSearch, term, urlTerm, instant, willWrite]);
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    rememberSearch(term);
    if (onSearch) window.history.pushState(null, "", searchHref(term));
    else router.push(searchHref(term));
  }
  return (
    <form role="search" className="study-bar-search" onSubmit={submit} aria-label={t("Search the textbook")}>
      <InputGroup data-size="compact">
        <InputGroupAddon>
          <Icon name="search" size={18} />
        </InputGroupAddon>
        <InputGroupInput
          ref={field}
          type="search"
          name="q"
          value={term}
          onFocus={prepare}
          onChange={(event) => setTerm(event.target.value)}
          placeholder={t("Search words, grammar, sentences")}
          aria-label={t("Search words, grammar, sentences")}
          aria-keyshortcuts="/"
          autoComplete="off"
          enterKeyHint="search"
        />
        <InputGroupAddon align="inline-end">
          <kbd className="key-hint" aria-hidden="true">/</kbd>
        </InputGroupAddon>
      </InputGroup>
    </form>
  );
}

/** Lesson number and Hanzi title from the saved lesson place ("Lesson 3 · 你叫什么名字"). */
function lessonResume(entry: { href: string; label: string } | undefined) {
  if (!entry || !isStudyPath(entry.href)) return null;
  const number = /^\/lessons\/(\d+)/u.exec(entry.href)?.[1];
  if (!number) return null;
  const title = entry.label.includes(" · ") ? entry.label.slice(entry.label.indexOf(" · ") + 3) : "";
  return { number: Number(number), title, href: resumeStudyHref(entry.href) };
}

/**
 * Today strip: reviews due, today's writing goal and the lesson being read.
 * Each counter reads existing records only and stays hidden until it has
 * something to say (quiet zeros).
 */
export function TodayStrip() {
  const t = useT();
  const preferences = useAppPreferences();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  const records = useLiveQuery(async () => {
    try {
      const [cards, attempts, place] = await Promise.all([
        db.reviewCards.toArray(),
        db.writingAttempts.toArray(),
        db.studyDestinations.get("lesson"),
      ]);
      return { cards, attempts, place };
    } catch {
      return null;
    }
  }, []);
  if (!records) return null;
  const due = summarizeReviewCards(records.cards, now).due.length;
  const practice = records.attempts.length ? summarizePractice(records.attempts, new Date(now), preferences?.writingGoal) : null;
  const lesson = lessonResume(records.place);
  if (!due && !practice && !lesson) return null;
  return (
    <ul className="today-strip" aria-label={t("Today")}>
      {due ? (
        <li>
          <Link href="/review" className="today-chip" data-icon-host="" title={t(due === 1 ? "{count} review due" : "{count} reviews due", { count: due })}>
            <Icon name="review" size={18} />
            <span className="today-count">{due}</span>
            <span className="today-label">{t("due")}</span>
            <span className="sr-only">{t(due === 1 ? "{count} review due" : "{count} reviews due", { count: due })}</span>
          </Link>
        </li>
      ) : null}
      {practice ? (
        <li>
          <Link href="/writing" className="today-chip" data-icon-host="" title={t("{today} of {goal} characters today", { today: practice.today, goal: practice.goal })}>
            <Icon name="pen" size={18} />
            <Progress
              cells
              tone="night"
              className="today-goal"
              aria-label={t("Characters finished today")}
              value={practice.today}
              max={practice.goal}
              complete={practice.goalMet}
            />
            <span className="today-count today-goal-count">{`${practice.today}/${practice.goal}`}</span>
          </Link>
        </li>
      ) : null}
      {lesson ? (
        <li>
          <Link
            href={lesson.href}
            className="today-chip"
            data-icon-host=""
            aria-label={lesson.title ? `${t("Continue Lesson {number}", { number: lesson.number })} · ${lesson.title}` : t("Continue Lesson {number}", { number: lesson.number })}
          >
            <Icon name="book" size={18} />
            <span className="today-label today-continue">
              <span>{`L${lesson.number}`}</span>
              {lesson.title ? (
                <span className="today-lesson-title" lang="zh-Hans">
                  {" · "}
                  {lesson.title}
                </span>
              ) : null}
            </span>
          </Link>
        </li>
      ) : null}
    </ul>
  );
}
