"use client";
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, type LessonDownload } from "@/lib/storage/db.client";
import { validateLesson } from "@/lib/corpus/validation.generated";
import { LessonReader } from "@/components/lessons/LessonReader";

export function StudyPage() {
  const [number, setNumber] = useState<number | null>(null);
  const [record, setRecord] = useState<LessonDownload | null | undefined>(
    undefined,
  );
  const [message, setMessage] = useState("");
  const downloads = useLiveQuery(() => db.lessonDownloads.toArray());
  useEffect(() => {
    let active = true;
    const requested = new URLSearchParams(window.location.search).get("lesson");
    void (async () => {
      const saved =
        requested && /^\d+$/.test(requested)
          ? await db.lessonDownloads.get(`dc2-ec1:${Number(requested)}`)
          : undefined;
      if (active) {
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
        <div className="skeleton large" />
      </div>
    );
  if (record && validateLesson(record.payload))
    return (
      <>
        <p className="notice">
          Downloaded lesson · saved{" "}
          {new Date(record.downloadedAt).toLocaleDateString()}. Progress stays
          on this device.
        </p>
        <LessonReader
          lesson={record.payload}
          revision={record.corpusRevision}
        />
      </>
    );
  return (
    <>
      <h1>Downloaded study</h1>
      <p className="muted">
        Choose a saved lesson to continue without a connection.
      </p>
      {message ? <p className="notice error">{message}</p> : null}
      {number ? (
        <p className="notice">
          Lesson {number} is not downloaded on this device. Reconnect and save
          it from Downloads.
        </p>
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
        <div className="empty">
          <p>
            No lessons are saved yet. While online, open Downloads and save a
            lesson explicitly.
          </p>
          <a className="button button-primary" href="/downloads">
            Open Downloads
          </a>
        </div>
      )}
    </>
  );
}
