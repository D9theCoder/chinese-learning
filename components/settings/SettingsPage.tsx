"use client";
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/storage/db.client";
import { Button } from "@/components/ui/button";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { Card } from "@/components/ui/card";
import { CheckboxField } from "@/components/ui/checkbox-field";
import { LabeledField as Field } from "@/components/ui/labeled-field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
export function SettingsPage() {
  const preferences = useLiveQuery(() => db.preferences.toArray());
  const [message, setMessageText] = useState("");
  const [failed, setFailed] = useState(false);
  const setMessage = (value: string, error = true) => {
    setFailed(error);
    setMessageText(value);
  };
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
      setMessage("Backup exported. Keep it outside browser storage.", false);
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
        false,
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
      <Card className="panel">
        <h2>Reading preferences</h2>
        <div className="toolbar">
          <CheckboxField
            checked={
              preferences?.find((preference) => preference.id === "pinyin")
                ?.value !== false
            }
            onCheckedChange={(checked) =>
              void db.preferences
                .put({ id: "pinyin", value: checked === true })
                .catch(() => setMessage("Preference could not be saved."))
            }
          >
            Show printed pinyin
          </CheckboxField>
          <CheckboxField
            checked={
              preferences?.find((preference) => preference.id === "meanings")
                ?.value !== false
            }
            onCheckedChange={(checked) =>
              void db.preferences
                .put({ id: "meanings", value: checked === true })
                .catch(() => setMessage("Preference could not be saved."))
            }
          >
            Show source meanings
          </CheckboxField>
        </div>
        <Field label="Chinese text size" htmlFor="font-size">
          <Select
            value={String(
              preferences?.find((preference) => preference.id === "fontSize")
                ?.value ?? "regular",
            )}
            onValueChange={(value) =>
              void db.preferences
                .put({ id: "fontSize", value })
                .catch(() => setMessage("Preference could not be saved."))
            }
          >
            <SelectTrigger id="font-size"><SelectValue /></SelectTrigger>
            <SelectContent position="popper" align="start">
              <SelectItem value="regular">Regular</SelectItem>
              <SelectItem value="large">Larger</SelectItem>
            </SelectContent>
          </Select>
        </Field>
      </Card>
      <h2>Export and restore</h2>
      <p className="muted">
        Browser storage can be evicted. A backup includes downloaded textbook
        text and your learning records; keep it private.
      </p>
      <Button onClick={() => void exportBackup()} disabled={busy}>
        Export backup
      </Button>
      <Field
        className="file-input"
        label="Choose a backup to restore"
        htmlFor="backup-file"
      >
        <Input
          id="backup-file"
          type="file"
          accept="application/json,.json"
          disabled={busy}
          onChange={(event) => {
            setBackup(null);
            const file = event.target.files?.[0];
            if (file && file.size <= 50 * 1024 * 1024)
              void file
                .text()
                .then(setBackup)
                .catch(() => setMessage("This backup could not be read."));
            else if (file) setMessage("Choose a backup smaller than 50 MB.");
          }}
        />
      </Field>
      {backup ? (
        <Alert variant="warning">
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
        </Alert>
      ) : null}
      {message ? (
        <Alert
          variant={failed ? "error" : "success"}
          role={failed ? undefined : "status"}
        >
          {message}
        </Alert>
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
