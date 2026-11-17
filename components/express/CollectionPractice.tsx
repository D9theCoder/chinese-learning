"use client";
import { useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, type CollectionPractice as SavedPractice } from "@/lib/storage/db.client";
import { practiceEntries, resolvePractice } from "@/lib/express/practice";
import type { LearningEntry } from "@/lib/express/types";
import { text, object } from "@/lib/corpus/content";
import { useStudyDestination } from "@/lib/navigation/use-study-destination";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/layout/Icon";
import { Card } from "@/components/ui/card";
import { StudyAlert } from "@/components/ui/study-alert";
import { PinyinText } from "@/components/ui/pinyin-text";
import { LabeledField } from "@/components/ui/labeled-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SourceContent } from "@/components/source/SourceContent";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SessionHeading } from "@/components/ui/SessionHeading";
import { useT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";
import { userMessage, UserFacingError } from "@/lib/errors";

export default function CollectionPractice({
  entries,
  selection,
  revision,
  expressRevision,
  route,
  title,
  active,
  onActiveChange,
}: {
  entries: LearningEntry[];
  selection: LearningEntry[];
  revision: string;
  expressRevision: string;
  route: string;
  title: string;
  active: boolean;
  onActiveChange: (value: boolean) => void;
}) {
  const t = useT();
  const saved = useLiveQuery(async () => {
    try {
      return (await db.collectionPractice.get(route)) ?? null;
    } catch {
      return "unavailable" as const;
    }
  }, [route]);
  const [size, setSize] = useState("8");
  const [save, setSave] = useState<{ status: "idle" | "saving" } | { status: "saved" | "failed"; text: string }>({ status: "idle" });
  const busy = save.status === "saving";
  const session = saved && saved !== "unavailable" ? saved : null;
  const resolved = session ? resolvePractice(session, entries, revision, expressRevision) : null;
  const index = session?.answers.length ?? 0;
  const current = resolved?.[index];
  const heading = useRef<HTMLHeadingElement>(null);
  const practiceHref = `${route}${route.includes("?") ? "&" : "?"}practice=1`;
  const destinationError = useStudyDestination(
    active && session
      ? {
          id: "express",
          href: practiceHref,
          label: `${title} practice`,
          itemId: current?.locator.itemId ?? session.entryIds.at(-1),
        }
      : null,
  );
  useEffect(() => {
    if (active) heading.current?.focus({ preventScroll: true });
  }, [active, index]);

  async function write(next: SavedPractice, starting = false) {
    setSave({ status: "saving" });
    try {
      await db.transaction("rw", db.collectionPractice, async () => {
        const latest = await db.collectionPractice.get(route);
        if ((latest?.updatedAt ?? null) !== (session?.updatedAt ?? null))
          throw new UserFacingError("Practice changed in another tab. Reload this collection before continuing.");
        await db.collectionPractice.put({ ...next, updatedAt: new Date().toISOString() });
      });
      setSave({ status: "idle" });
      if (starting) onActiveChange(true);
    } catch (reason) {
      setSave({
        status: "failed",
        text: t(userMessage(reason) ?? "Practice could not be saved. Check browser storage and retry."),
      });
    }
  }
  function start(repeat = false) {
    const entryIds =
      repeat && session
        ? session.entryIds.filter((_, i) => session.answers[i] === "again")
        : practiceEntries(selection, Number(size)).map((entry) => entry.locator.itemId);
    if (!entryIds.length) return;
    void write(
      { id: route, entryIds, revision, expressRevision, answers: [], revealed: false, updatedAt: "" },
      true,
    );
  }
  const feedback = (
    <>
      {save.status === "failed" || destinationError ? (
        <StudyAlert variant="error">{save.status === "failed" ? save.text : t(destinationError)}</StudyAlert>
      ) : null}
      {save.status === "saved" ? (
        <StudyAlert variant="success" role="status">
          {save.text}
        </StudyAlert>
      ) : null}
    </>
  );
  if (saved === "unavailable")
    return (
      <StudyAlert variant="error">
        <T>Saved practice could not be read. Check browser storage, then reload this collection.</T>
      </StudyAlert>
    );
  if (saved === undefined)
    return (
      <div className="absolute top-[5px] right-0 h-11 flex items-center collection-practice-start">
        <Button variant="secondary" disabled aria-label={t("Checking saved practice")}>
          <T>Practice</T>
        </Button>
      </div>
    );
  if (!active)
    return (
      <div className="absolute top-[5px] right-0 h-11 flex items-center collection-practice-start">
        <Popover>
          <PopoverTrigger asChild>
            <Button data-slot="button" variant="secondary" aria-label={t("Practice this collection")}>
              <T>Practice</T>
            </Button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="w-[min(340px,_calc(100vw_-_36px))] p-4.5 collection-practice-options"
          >
            <strong><T>Practice this collection</T></strong>
            <p className="small muted">
              <T>Recall a small set, then reveal the supporting text. Lesson completion and review enrollment stay separate.</T>
            </p>
            {session && resolved && index < session.entryIds.length ? (
              <Button onClick={() => onActiveChange(true)}>
                <T params={{ done: index, total: session.entryIds.length }}>{"Resume practice · {done} of {total} done"}</T>
              </Button>
            ) : (
              <>
                <LabeledField label={t("Session size")} htmlFor="practice-size">
                  <Select value={size} onValueChange={setSize}>
                    <SelectTrigger id="practice-size">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[5, 8, 10].map((value) => (
                        <SelectItem key={value} value={String(value)}>
                          <T params={{ count: value }}>{"Up to {count} entries"}</T>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </LabeledField>
                <Button disabled={busy || !selection.length} onClick={() => start()}>
                  <T>Start practice</T>
                </Button>
              </>
            )}
            {feedback}
          </PopoverContent>
        </Popover>
      </div>
    );
  if (!session || !resolved)
    return (
      <Card className="block gap-0 bg-card rounded-(--radius) p-6 mb-6.5 my-5 collection-practice">
        <h2><T>Start a fresh practice session</T></h2>
        <p>
          {session
            ? t("The source or collection changed, or a saved entry is no longer in this selection. Your previous answers are retained until you start again.")
            : t("Choose a small set from this collection to begin.")}
        </p>
        <div className="flex flex-wrap items-center gap-2.5 study-inline-actions">
          <Button disabled={busy || !selection.length} onClick={() => start()}>
            <T>Start a new session</T>
          </Button>
          <Button variant="secondary" onClick={() => onActiveChange(false)}>
            <Icon name="back" />
            <T>Back to collection</T>
          </Button>
        </div>
        {feedback}
      </Card>
    );
  if (!current) {
    const again = session.answers.filter((answer) => answer === "again").length;
    return (
      <Card className="block gap-0 bg-card rounded-(--radius) p-6 mb-6.5 my-5 collection-practice">
        <h2 ref={heading} tabIndex={-1}>
          <T>Practice session complete</T>
        </h2>
        <p>
          <T params={{ count: session.entryIds.length, recalled: session.entryIds.length - again, again }}>{"{count} entries practiced. You marked {recalled} recalled and {again} to try again."}</T>
        </p>
        <p className="small muted"><T>These are your recall ratings, without a correctness score.</T></p>
        <div className="flex flex-wrap items-center gap-2.5 study-inline-actions">
          {again ? (
            <Button disabled={busy} onClick={() => start(true)}>
              <T params={{ count: again }}>{"Practice {count} again"}</T>
            </Button>
          ) : null}
          <Button variant="secondary" onClick={() => onActiveChange(false)}>
            <Icon name="back" />
            <T>Back to collection</T>
          </Button>
        </div>
        {feedback}
      </Card>
    );
  }
  const hanzi = text(current.record.hanzi) ?? text(current.record.topic_zh);
  return (
    <Card className="block gap-0 bg-card rounded-(--radius) p-6 mb-6.5 my-5 collection-practice">
      <SessionHeading>
        <h2 ref={heading} tabIndex={-1}>
          <T>Entry</T> {index + 1} of {session.entryIds.length}
        </h2>
        <Button variant="ghost" onClick={() => onActiveChange(false)}>
          <T>Save and leave practice</T>
        </Button>
      </SessionHeading>
      {current.context?.length ? (
        <p className="small muted"><T>From a source dialogue. Reveal the answer to see the preceding turn.</T></p>
      ) : null}
      <p className="text-(length:--type-review) text-center my-7 mx-0 font-[450] review-front" lang="zh-Hans">
        {hanzi}
      </p>
      <p>
        <T>{current.locator.kind === "grammar" ? t("Recall how this pattern is used before revealing.") : t("Recall the pronunciation and meaning before revealing.")}</T>
      </p>
      {session.revealed ? (
        <div className="pt-4 border-t border-t-border practice-answer">
          {current.context?.map((context) => (
            <div key={context.locator.itemId}>
              <span className="small muted"><T>Previous source turn</T></span>
              <p lang="zh-Hans">{text(context.record.hanzi)}</p>
              <p>{context.english.text ?? t("Meaning not supplied")}</p>
            </div>
          ))}
          {current.locator.kind === "grammar" ? (
            <SourceContent value={current.record} translations={current.aids} context="Grammar answer" />
          ) : (
            <>
              <p className="text-pinyin">
                <PinyinText>{text(current.record.pinyin) ?? t("Pinyin not supplied")}</PinyinText>
              </p>
              <p>{current.english.text ?? t("Meaning not supplied")}</p>
            </>
          )}
          <div className="flex flex-wrap items-center gap-2.5 study-inline-actions">
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() =>
                void write({ ...session, answers: [...session.answers, "again"], revealed: false })
              }
            >
              <T>Try again later</T>
            </Button>
            <Button
              disabled={busy}
              onClick={() =>
                void write({ ...session, answers: [...session.answers, "recalled"], revealed: false })
              }
            >
              <T>I recalled it</T>
            </Button>
            {current.locator.kind === "word" ? (
              <Button
                variant="secondary"
                disabled={busy}
                onClick={async () => {
                  setSave({ status: "saving" });
                  try {
                    const { enrollVocabulary } = await import("@/lib/review/fsrs");
                    const added = await enrollVocabulary(
                      {
                        id: current.locator.itemId,
                        hanzi: text(current.record.hanzi)!,
                        pinyin: text(current.record.pinyin),
                        meaning: text(object(current.record.definitions).en),
                      },
                      revision,
                    );
                    setSave({
                      status: "saved",
                      text: added ? t("Added to vocabulary review.") : t("Already in vocabulary review."),
                    });
                  } catch {
                    setSave({
                      status: "failed",
                      text: t("Review enrollment could not be saved. Check browser storage and retry."),
                    });
                  }
                }}
              >
                <T>Add to vocabulary review</T>
              </Button>
            ) : null}
          </div>
        </div>
      ) : (
        <Button disabled={busy} onClick={() => void write({ ...session, revealed: true })}>
          <T>Reveal supporting text</T>
        </Button>
      )}
      {feedback}
    </Card>
  );
}
