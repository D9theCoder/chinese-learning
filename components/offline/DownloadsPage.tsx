"use client";
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/storage/db.client";
import { object, records, text } from "@/lib/corpus/content";
import {
  downloadLesson,
  deleteDownload,
  offlineStatuses,
  SourceRevisionChanged,
} from "@/lib/offline/download-manager";
import { Button } from "@/components/ui/button";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { Card } from "@/components/ui/card";
import { Empty } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckboxField } from "@/components/ui/checkbox-field";
import { LabeledField as Field } from "@/components/ui/labeled-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
export function DownloadsPage() {
  const downloads = useLiveQuery(() => db.lessonDownloads.toArray());
  const [catalog, setCatalog] = useState<{ number: number; title: string }[]>(
    [],
  );
  const [selected, setSelected] = useState("");
  const [writing, setWriting] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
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
        if (!abort.signal.aborted) {
          setFailed(true);
          setMessage(
            "The online catalog is unavailable. Your saved lessons are listed below. Reconnect to download another lesson.",
          );
        }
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
    const saved = downloads ?? [];
    void offlineStatuses(saved)
      .then((statuses) => saved.map((download, index) => {
        const status = statuses[index];
        return [
          download.key,
          status.writingReady
            ? "Ready offline · text and writing"
            : status.ready
              ? "Text ready offline · writing incomplete"
              : "Saved · offline shell not ready",
        ];
      }))
      .then((entries) => {
        if (active) setStatuses(Object.fromEntries(entries));
      })
      .catch(() => {
        if (active) {
          setFailed(true);
          setMessage(
            "Some offline assets could not be checked. Retry while online.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, [downloads]);
  async function save(replace = false) {
    if (!selected) return;
    setBusy(true);
    setReplacement(false);
    setFailed(false);
    try {
      await downloadLesson(Number(selected), {
        writing,
        replace,
        onProgress: (value) => {
          setFailed(false);
          setMessage(value);
        },
      });
    } catch (error) {
      setFailed(true);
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
      <Card className="panel">
        <Field label="Choose an available lesson" htmlFor="download-lesson">
          <Select
            value={selected}
            onValueChange={setSelected}
            disabled={!catalog.length || busy}
          >
            <SelectTrigger id="download-lesson">
              <SelectValue placeholder="Catalog unavailable offline" />
            </SelectTrigger>
            <SelectContent position="popper" align="start">
              {catalog.map((lesson) => (
                <SelectItem value={String(lesson.number)} key={lesson.number}>
                  Lesson {lesson.number} · {lesson.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <CheckboxField
          checked={writing}
          onCheckedChange={(checked) => setWriting(checked === true)}
          disabled={busy}
        >
          Include character data for writing
        </CheckboxField>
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
          <Alert
            variant={failed ? "error" : "info"}
            role={failed ? undefined : "status"}
          >
            {message}
          </Alert>
        ) : null}
      </Card>
      <h2>Saved lessons</h2>
      {downloads === undefined ? (
        <div role="status" aria-label="Checking saved lessons">
          <p>Checking saved lessons…</p>
          <Skeleton className="large" />
        </div>
      ) : downloads.length ? (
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
              <Button asChild variant="secondary">
                <a href={`/study?lesson=${download.payload.lesson_number}`}>
                  Read saved lesson
                </a>
              </Button>
            </div>
            <Button
              variant="destructive"
              onClick={() =>
                void deleteDownload(download.key).catch(() => {
                  setFailed(true);
                  setMessage("This download could not be removed. Retry.");
                })
              }
            >
              Remove
            </Button>
          </div>
        ))
      ) : (
        <Empty className="study-empty">
          <p>No lessons are saved yet. Choose a lesson above while online.</p>
        </Empty>
      )}
      {storage ? (
        <p className="small muted" style={{ marginTop: 24 }}>
          {storage}
        </p>
      ) : null}
      <Button asChild variant="ghost">
        <a href="/settings">Export or restore your learning records</a>
      </Button>
    </>
  );
}
