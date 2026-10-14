"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, type LessonDownload } from "@/lib/storage/db.client";
import { validateLesson } from "@/lib/corpus/validation.generated";
import { loadLessonTranslations } from "@/lib/learning/translations-loader";
import type { LearningTranslations } from "@/lib/learning/translations";
import { Button } from "@/components/ui/button";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { Empty } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";

const LessonReader = dynamic(() =>
  import("@/components/lessons/LessonReader").then((module) => module.LessonReader),
  {
    loading: () => (
      <div role="status" aria-label="Opening your downloaded lesson">
        <Skeleton className="large" />
      </div>
    ),
  },
);

export function StudyPage() {
  const [number, setNumber] = useState<number | null>(null);
  const [record, setRecord] = useState<LessonDownload | null | undefined>(
    undefined,
  );
  const [message, setMessage] = useState("");
  const [translations, setTranslations] = useState<LearningTranslations>({});
  const downloads = useLiveQuery(() => db.lessonDownloads.toArray());
  useEffect(() => {
    let active = true;
    const requested = new URLSearchParams(window.location.search).get("lesson");
    void (async () => {
      const saved =
        requested && /^\d+$/.test(requested)
          ? await db.lessonDownloads.get(`dc2-ec1:${Number(requested)}`)
          : undefined;
      const aids = saved && validateLesson(saved.payload)
        ? await loadLessonTranslations(saved.lessonId)
        : {};
      if (active) {
        setTranslations(aids);
        setNumber(requested ? Number(requested) : null);
        setRecord(saved ?? null);
      }
    })().catch(() => {
      if (active) {
        setRecord(null);
        setMessage(
          "Downloaded lessons could not be read. Check browser storage, or restore an exported backup.",
        );
      }
    });
    return () => {
      active = false;
    };
  }, []);
  if (record === undefined)
    return (
      <div role="status">
        <h1>Opening your downloaded study</h1>
        <Skeleton className="large" />
      </div>
    );
  if (record && validateLesson(record.payload))
    return (
      <>
        <Alert>
          Downloaded lesson · saved{" "}
          {new Date(record.downloadedAt).toLocaleDateString()}. Progress stays
          on this device.
        </Alert>
        <LessonReader
          lesson={record.payload}
          revision={record.corpusRevision}
          translations={translations}
        />
      </>
    );
  return (
    <>
      <h1>Downloaded study</h1>
      <p className="muted">
        Choose a saved lesson to continue without a connection.
      </p>
      {message ? <Alert variant="error">{message}</Alert> : null}
      {number ? (
        <Alert variant="warning" role="status">
          Lesson {number} is not downloaded on this device. Reconnect and save
          it from Downloads.
        </Alert>
      ) : null}
      {downloads?.length ? (
        downloads.map((download) => (
          <a
            key={download.key}
            className="lesson-row"
            href={`/study?lesson=${download.payload.lesson_number}`}
          >
            <div className="lesson-row-body">
              <div className="zh" lang="zh-Hans">
                {download.payload.title.zh}
              </div>
              <span className="small muted">
                Lesson {download.payload.lesson_number} ·{" "}
                {download.payload.title.en}
              </span>
            </div>
          </a>
        ))
      ) : (
        <Empty className="study-empty">
          <p>
            No lessons are saved yet. While online, open Downloads and save a
            lesson explicitly.
          </p>
          <Button asChild>
            <a href="/downloads">Open Downloads</a>
          </Button>
        </Empty>
      )}
    </>
  );
}
