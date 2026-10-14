"use client";
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/storage/db.client";
import { object, records, text } from "@/lib/corpus/content";
import {
  downloadLesson,
  deleteDownload,
  offlineStatus,
  SourceRevisionChanged,
} from "@/lib/offline/download-manager";
import { Button } from "@/components/ui/button";
export function DownloadsPage() {
  const downloads = useLiveQuery(() => db.lessonDownloads.toArray());
  const [catalog, setCatalog] = useState<{ number: number; title: string }[]>(
    [],
  );
  const [selected, setSelected] = useState("");
  const [writing, setWriting] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [replacement, setReplacement] = useState(false);
  const [storage, setStorage] = useState("");
  const [statuses, setStatuses] = useState<Record<string, string>>({});
  useEffect(() => {
    const abort = new AbortController();
    void fetch("/api/corpus/lessons", { signal: abort.signal })
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then((value) => {
        const lessons = records(object(value).data).filter(
          (lesson) => typeof lesson.lesson_number === "number",
        );
        setCatalog(
          lessons.map((lesson) => ({
            number: Number(lesson.lesson_number),
            title: text(object(lesson.title).zh) ?? "Source lesson",
          })),
        );
        const query = new URLSearchParams(window.location.search).get("lesson");
        setSelected(
          query &&
            lessons.some((lesson) => String(lesson.lesson_number) === query)
            ? query
            : String(lessons[0]?.lesson_number ?? ""),
        );
      })
      .catch(() => {
        if (!abort.signal.aborted)
          setMessage(
            "The online catalog is unavailable. Your saved lessons are listed below.",
          );
      });
    if (navigator.storage?.estimate)
      void navigator.storage.estimate().then((estimate) => {
        if (!abort.signal.aborted)
          setStorage(
            `Browser storage used: ${((estimate.usage ?? 0) / 1024 / 1024).toFixed(1)} MB. Storage can be evicted; keep an exported backup.`,
          );
      });
    return () => abort.abort();
  }, []);
  useEffect(() => {
    let active = true;
    void Promise.all(
      (downloads ?? []).map(async (download) => {
        const status = await offlineStatus(download);
        return [
          download.key,
          status.writingReady
            ? "Ready offline · text and writing"
            : status.ready
              ? "Text ready offline · writing incomplete"
              : "Saved · offline shell not ready",
        ];
      }),
    )
      .then((entries) => {
        if (active) setStatuses(Object.fromEntries(entries));
      })
      .catch(() => {
        if (active)
          setMessage(
            "Some offline assets could not be checked. Retry while online.",
          );
      });
    return () => {
      active = false;
    };
  }, [downloads]);
  async function save(replace = false) {
    if (!selected) return;
    setBusy(true);
    setReplacement(false);
    try {
      await downloadLesson(Number(selected), {
        writing,
        replace,
        onProgress: setMessage,
      });
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Download failed. Check device storage and retry.",
      );
      if (error instanceof SourceRevisionChanged) setReplacement(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="page-intro">
        <h1>Your offline library</h1>
        <p>
          Save the lessons you want on this device. Character data is downloaded
          only when you ask for writing practice.
        </p>
      </div>
      <div className="panel">
        <label className="field-label" htmlFor="download-lesson">
          Choose an available lesson
        </label>
        <select
          id="download-lesson"
          value={selected}
          onChange={(event) => setSelected(event.target.value)}
          disabled={!catalog.length || busy}
        >
          {catalog.length ? (
            catalog.map((lesson) => (
              <option value={lesson.number} key={lesson.number}>
                Lesson {lesson.number} · {lesson.title}
              </option>
            ))
          ) : (
            <option value="">Catalog unavailable offline</option>
          )}
        </select>
        <div className="toolbar">
          <label>
            <input
              type="checkbox"
              checked={writing}
              onChange={(event) => setWriting(event.target.checked)}
              disabled={busy}
            />
            Include character data for writing
          </label>
        </div>
        <Button onClick={() => void save()} disabled={busy || !selected}>
          {busy ? "Saving lesson…" : "Download lesson"}
        </Button>
        {replacement ? (
          <Button
            variant="secondary"
            onClick={() => void save(true)}
            disabled={busy}
          >
            Replace downloaded source; keep progress
          </Button>
        ) : null}
        {message ? (
          <p className="notice" role="status">
            {message}
          </p>
        ) : null}
      </div>
      <h2>Saved lessons</h2>
      {downloads?.length ? (
        downloads.map((download) => (
          <div className="storage-row" key={download.key}>
            <div>
              <div className="zh" lang="zh-Hans">
                {download.payload.title.zh}
              </div>
              <p className="small muted">
                Lesson {download.payload.lesson_number} ·{" "}
                {statuses[download.key] ?? "Checking offline assets…"}
              </p>
              {download.missingCharacters.length ? (
                <p className="small muted">
                  {download.missingCharacters.length} characters lack saved
                  writing data.
                </p>
              ) : null}
              <a
                className="button button-secondary"
                href={`/study?lesson=${download.payload.lesson_number}`}
              >
                Read saved lesson
              </a>
            </div>
            <Button
              variant="destructive"
              onClick={() =>
                void deleteDownload(download.key).catch(() =>
                  setMessage("This download could not be removed. Retry."),
                )
              }
            >
              Remove
            </Button>
          </div>
        ))
      ) : (
        <div className="empty">
          <p>No lessons are saved yet. Choose a lesson above while online.</p>
        </div>
      )}
      {storage ? (
        <p className="small muted" style={{ marginTop: 24 }}>
          {storage}
        </p>
      ) : null}
      <a className="button button-ghost" href="/settings">
        Export or restore your learning records
      </a>
    </>
  );
}
