"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Bookmark } from "lucide-react";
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

const flaggedRowClass =
  "flex items-start justify-between gap-5 py-5 max-md:flex-col max-md:gap-2.5 [&+&]:border-t [&+&]:border-border [&_p]:mt-0 [&_p]:mb-1.5 [&_p]:[overflow-wrap:anywhere] [&>div]:flex-1 [&>[data-slot=button]]:shrink-0";

export default function FlaggedMaterial() {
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
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");
  useEffect(() => {
    if (!key || key === "[]") return;
    const abort = new AbortController();
    fetch("/api/corpus/flags", {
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
            error: "Your flags are saved, but their source material needs a connection. Reconnect and retry.",
          });
      });
    return () => abort.abort();
  }, [key, retry]);
  const current = resource?.key === key ? resource : null;
  async function unflag(id: string) {
    setBusy(id);
    setActionError("");
    try {
      await toggleStudyMark(id, "flagged");
    } catch {
      setActionError("The flag could not be removed. Check browser storage and retry.");
    } finally {
      setBusy(null);
    }
  }
  return (
    <>
      <Button asChild variant="link">
        <Link href="/express">
          <Icon name="back" />
          Express Learn
        </Link>
      </Button>
      <div className="page-intro">
        <h1>Flagged material</h1>
        <p>Everything you saved for later, across your textbook and practice.</p>
      </div>
      {actionError ? <StudyAlert variant="error">{actionError}</StudyAlert> : null}
      {marks === null || current?.error ? (
        <StudyAlert variant="error">
          <p>{current?.error ?? "Your saved flags could not be read. Check browser storage and retry."}</p>
          <Button
            variant="secondary"
            onClick={() => {
              setResource(null);
              setRetry((value) => value + 1);
            }}
          >
            Retry
          </Button>
        </StudyAlert>
      ) : marks === undefined || (key !== "[]" && !current?.entries) ? (
        <div role="status" aria-label="Loading flagged material">
          <Skeleton />
          <Skeleton />
        </div>
      ) : !marks.length ? (
        <Empty className="study-empty">
          <Bookmark size={24} aria-hidden="true" />
          <h2>No flagged material yet</h2>
          <p>
            Use Flag for later on a word, grammar point, sentence, section, or character. It will appear here.
          </p>
          <Button asChild>
            <Link href="/express">Explore material</Link>
          </Button>
        </Empty>
      ) : (
        <>
          <p className="small muted" role="status">
            {marks.length} saved flags
          </p>
          {flagGroups.map((group) => {
            const entries = current?.entries?.filter((entry) => entry.kind === group.kind) ?? [];
            if (!entries.length) return null;
            return (
              <section className="my-7" key={group.kind}>
                <h2>
                  {group.label} <span className="small muted">{entries.length}</span>
                </h2>
                <Card className="px-6 max-md:px-[18px]">
                  {entries.map((entry) => (
                    <div className={flaggedRowClass} key={entry.id}>
                      <div>
                        <p lang={/\p{Script=Han}/u.test(entry.title) ? "zh-Hans" : undefined} className="zh">
                          {entry.title}
                        </p>
                        {entry.pinyin ? (
                          <p className="pinyin">
                            <PinyinText>{entry.pinyin}</PinyinText>
                          </p>
                        ) : null}
                        {entry.meaning ? <p>{entry.meaning}</p> : null}
                        <p className="small muted">
                          {entry.lessonNumber
                            ? `Lesson ${entry.lessonNumber}`
                            : entry.kind === "unavailable"
                              ? "The source item is unavailable. Your flag is retained."
                              : "Character practice"}
                        </p>
                        {entry.href ? (
                          <Button asChild variant="link">
                            <Link prefetch={false} href={entry.href}>
                              {entry.kind === "characters"
                                ? "Open writing practice"
                                : "Open original context"}
                            </Link>
                          </Button>
                        ) : null}
                      </div>
                      <Button
                        variant="ghost"
                        disabled={busy !== null}
                        onClick={() => void unflag(entry.id)}
                        aria-label={`Remove flag: ${entry.title}`}
                      >
                        <Bookmark size={18} fill="currentColor" aria-hidden="true" />
                        {busy === entry.id ? "Removing…" : "Remove flag"}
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
