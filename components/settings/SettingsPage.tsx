"use client";
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/storage/db.client";
import { Button } from "@/components/ui/button";
export function SettingsPage() {
  const preferences = useLiveQuery(() => db.preferences.toArray());
  const [message, setMessage] = useState("");
  const [backup, setBackup] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function exportBackup() {
    setBusy(true);
    try {
      const { exportData } = await import("@/lib/storage/export-import");
      const data = await exportData();
      const url = URL.createObjectURL(
        new Blob([data], { type: "application/json" }),
      );
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `chinese-learning-backup-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage("Backup exported. Keep it outside browser storage.");
    } catch {
      setMessage("Export failed. Check browser storage and retry.");
    } finally {
      setBusy(false);
    }
  }
  async function restore() {
    if (!backup) return;
    setBusy(true);
    try {
      const { importData } = await import("@/lib/storage/export-import");
      const count = await importData(backup);
      setBackup(null);
      setMessage(
        `Restored ${count} records. Existing records with the same IDs were replaced.`,
      );
    } catch {
      setMessage(
        "This backup could not be restored. Its format or records failed validation; existing data was retained.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="page-intro">
        <h1>Settings &amp; your data</h1>
        <p>Keep study preferences and independent backups on your terms.</p>
      </div>
      <div className="panel">
        <h2>Reading preferences</h2>
        <div className="toolbar">
          <label>
            <input
              type="checkbox"
              checked={
                preferences?.find((preference) => preference.id === "pinyin")
                  ?.value !== false
              }
              onChange={(event) =>
                void db.preferences
                  .put({ id: "pinyin", value: event.target.checked })
                  .catch(() => setMessage("Preference could not be saved."))
              }
            />
            Show printed pinyin
          </label>
          <label>
            <input
              type="checkbox"
              checked={
                preferences?.find((preference) => preference.id === "meanings")
                  ?.value !== false
              }
              onChange={(event) =>
                void db.preferences
                  .put({ id: "meanings", value: event.target.checked })
                  .catch(() => setMessage("Preference could not be saved."))
              }
            />
            Show source meanings
          </label>
        </div>
        <label className="field-label">
          Chinese text size
          <select
            value={String(
              preferences?.find((preference) => preference.id === "fontSize")
                ?.value ?? "regular",
            )}
            onChange={(event) =>
              void db.preferences
                .put({ id: "fontSize", value: event.target.value })
                .catch(() => setMessage("Preference could not be saved."))
            }
          >
            <option value="regular">Regular</option>
            <option value="large">Larger</option>
          </select>
        </label>
      </div>
      <h2>Export and restore</h2>
      <p className="muted">
        Browser storage can be evicted. A backup includes downloaded textbook
        text and your learning records; keep it private.
      </p>
      <Button onClick={() => void exportBackup()} disabled={busy}>
        Export backup
      </Button>
      <label className="field-label file-input">
        Choose a backup to restore
        <input
          type="file"
          accept="application/json,.json"
          disabled={busy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file && file.size <= 50 * 1024 * 1024)
              void file
                .text()
                .then(setBackup)
                .catch(() => setMessage("This backup could not be read."));
            else if (file) setMessage("Choose a backup smaller than 50 MB.");
          }}
        />
      </label>
      {backup ? (
        <div className="notice">
          <p>
            Restore will merge records by ID and replace matching local records.
            Export your current data first if you want to retain a separate
            copy.
          </p>
          <div className="toolbar">
            <Button onClick={() => void restore()} disabled={busy}>
              Restore selected backup
            </Button>
            <Button
              variant="secondary"
              onClick={() => setBackup(null)}
              disabled={busy}
            >
              Cancel restore
            </Button>
          </div>
        </div>
      ) : null}
      {message ? (
        <p className="notice" role="status">
          {message}
        </p>
      ) : null}
      <h2 style={{ marginTop: 36 }}>Source &amp; licenses</h2>
      <p className="small muted">
        Textbook content remains private and read-only. Audio and printed
        character diagrams are not included. Stroke geometry comes from Hanzi
        Writer Data / Make Me a Hanzi / Arphic Technology.
      </p>
      <a href="/hanzi-data/ARPHICPL.TXT">Read the stroke data license</a>
    </>
  );
}
