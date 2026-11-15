"use client";
import { corpusUrl } from "@/lib/corpus/urls";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { BookmarkIcon } from "@/components/icons";
import { db } from "@/lib/storage/db.client";
import { toggleStudyMark } from "@/lib/progress/study-marks";
import { flagGroups, type FlaggedEntry } from "@/lib/progress/flagged";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/layout/Icon";
import { Card } from "@/components/ui/card";
import { Empty } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { StudyAlert } from "@/components/ui/study-alert";
import { PinyinText } from "@/components/ui/pinyin-text";
import { useT, useStableT } from "@/lib/i18n/LanguageProvider";
import { cn } from "cn";
import { T } from "@/components/ui/T";

const flaggedRowClass =
  "flex items-start justify-between gap-5 py-5 max-md:flex-col max-md:gap-2.5 [&+&]:border-t [&+&]:border-border";
const flaggedTextClass = "mt-0 mb-1.5 [overflow-wrap:anywhere]";

/** The Flagged page, or (embedded) the Flagged tab of Review's Deck sheet. */
export default function FlaggedMaterial({ embedded = false }: { embedded?: boolean } = {}) {
  const t = useT();
  const Heading = embedded ? "h3" : "h2";
  const tStable = useStableT();
  const [retry, setRetry] = useState(0);
  const marks = useLiveQuery(async () => {
    try {
      return (await db.studyMarks.toArray()).filter((entry) => entry.flagged);
    } catch {
      return null;
    }
  }, [retry]);
  const key = marks ? JSON.stringify(marks.map((entry) => entry.id).sort()) : null;
  const [resource, setResource] = useState<{ key: string; entries?: FlaggedEntry[]; error?: string } | null>(
    null,
  );
  const [removal, setRemoval] = useState<{ status: "idle" | "failed" } | { status: "removing"; id: string }>({
    status: "idle",
  });
  const busy = removal.status === "removing" ? removal.id : null;
  useEffect(() => {
    if (!key || key === "[]") return;
    const abort = new AbortController();
    fetch(corpusUrl.flags, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: JSON.parse(key) }),
      cache: "no-store",
      signal: abort.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Source unavailable");
        const envelope = await response.json();
        if (!abort.signal.aborted) setResource({ key, entries: envelope.data });
      })
      .catch(() => {
        if (!abort.signal.aborted)
          setResource({
            key,
            error: tStable("Your flags are saved, but their source material needs a connection. Reconnect and retry."),
          });
      });
    return () => abort.abort();
  }, [key, retry, tStable]);
  const current = resource?.key === key ? resource : null;
  async function unflag(id: string) {
    setRemoval({ status: "removing", id });
    try {
      await toggleStudyMark(id, "flagged");
      setRemoval({ status: "idle" });
    } catch {
      setRemoval({ status: "failed" });
    }
  }
  return (
    <>
      {embedded ? null : (
        <>
          <Button asChild variant="link">
            <Link href="/express">
              <Icon name="back" />
              <T>Express Learn</T>
            </Link>
          </Button>
          <div className="page-intro">
            <h1><T>Flagged material</T></h1>
            <p><T>Everything you saved for later, across your textbook and practice.</T></p>
          </div>
        </>
      )}
      {removal.status === "failed" ? (
        <StudyAlert variant="error">{t("The flag could not be removed. Check browser storage and retry.")}</StudyAlert>
      ) : null}
      {marks === null || current?.error ? (
        <StudyAlert variant="error">
          <p>{current?.error ?? t("Your saved flags could not be read. Check browser storage and retry.")}</p>
          <Button
            variant="secondary"
            onClick={() => {
              setResource(null);
              setRetry((value) => value + 1);
            }}
          >
            <T>Retry</T>
          </Button>
        </StudyAlert>
      ) : marks === undefined || (key !== "[]" && !current?.entries) ? (
        <div role="status" aria-label={t("Loading flagged material")}>
          <Skeleton />
          <Skeleton />
        </div>
      ) : !marks.length ? (
        <Empty className="study-empty">
          <BookmarkIcon size={24} aria-hidden="true" />
          <Heading><T>No flagged material yet</T></Heading>
          <p>
            <T>Use Flag for later on a word, grammar point, sentence, section, or character. It will appear here.</T>
          </p>
          {embedded ? null : (
            <Button asChild>
              <Link href="/express"><T>Explore material</T></Link>
            </Button>
          )}
        </Empty>
      ) : (
        <>
          <p className="small muted" role="status">
            <T params={{ count: marks.length }}>{"{count} saved flags"}</T>
          </p>
          {flagGroups.map((group) => {
            const entries = current?.entries?.filter((entry) => entry.kind === group.kind) ?? [];
            if (!entries.length) return null;
            return (
              <section className={embedded ? "my-5" : "my-7"} key={group.kind}>
                <Heading>
                  {group.label} <span className="small muted">{entries.length}</span>
                </Heading>
                <Card className={embedded ? "px-4" : "px-6 max-md:px-[18px]"}>
                  {entries.map((entry) => (
                    <div className={flaggedRowClass} key={entry.id}>
                      <div className="flex-1">
                        <p lang={/\p{Script=Han}/u.test(entry.title) ? "zh-Hans" : undefined} className={cn("zh", flaggedTextClass)}>
                          {entry.title}
                        </p>
                        {entry.pinyin ? (
                          <p className={cn("pinyin", flaggedTextClass)}>
                            <PinyinText>{entry.pinyin}</PinyinText>
                          </p>
                        ) : null}
                        {entry.meaning ? <p className={flaggedTextClass}>{entry.meaning}</p> : null}
                        <p className={cn("small muted", flaggedTextClass)}>
                          {entry.lessonNumber
                            ? `Lesson ${entry.lessonNumber}`
                            : entry.kind === "unavailable"
                              ? t("The source item is unavailable. Your flag is retained.")
                              : t("Character practice")}
                        </p>
                        {entry.href ? (
                          <Button asChild variant="link">
                            <Link prefetch={false} href={entry.href}>
                              {entry.kind === "characters"
                                ? t("Open writing practice")
                                : t("Open original context")}
                            </Link>
                          </Button>
                        ) : null}
                      </div>
                      <Button
                        variant="ghost"
                        className="shrink-0"
                        disabled={busy !== null}
                        onClick={() => void unflag(entry.id)}
                        aria-label={`Remove flag: ${entry.title}`}
                      >
                        <BookmarkIcon size={18} fill="currentColor" aria-hidden="true" />
                        {busy === entry.id ? t("Removing…") : t("Remove flag")}
                      </Button>
                    </div>
                  ))}
                </Card>
              </section>
            );
          })}
        </>
      )}
    </>
  );
}
