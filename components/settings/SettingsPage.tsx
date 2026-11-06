"use client";
import { useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/storage/db.client";
import { exportData, importData, parseBackup, previewBackup } from "@/lib/storage/export-import";
import type { BackupPreview } from "@/lib/storage/export-import";
import { Button } from "@/components/ui/button";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { Card } from "@/components/ui/card";
import { CheckboxField } from "@/components/ui/checkbox-field";
import { LabeledField as Field } from "@/components/ui/labeled-field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { InstallApp } from "@/components/offline/InstallApp";
import { BackupStatus } from "./BackupStatus";
import { AppearanceSetting } from "./AppearanceSetting";
import { VoiceSetting } from "./VoiceSetting";
import { TutorSetting } from "./TutorSetting";
import { recordExportInitiated } from "@/lib/storage/backup-status";
import { LanguageSetting } from "./LanguageSetting";
import type { Params } from "@/lib/i18n";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { clearSourceCache } from "@/lib/storage/source-cache";

const cellClass = "border border-border px-2 py-1.5 text-left";
const headCellClass = `${cellClass} font-semibold text-muted-foreground`;
export function SettingsPage() {
  const { t, language } = useLanguage();
  const preferences = useLiveQuery(() => db.preferences.toArray());
  const [message, setMessageText] = useState<{ key: string; params?: Params } | null>(null);
  const [failed, setFailed] = useState(false);
  const setMessage = (value: string, error = true, params?: Params) => {
    setFailed(error);
    setMessageText({ key: value, params });
  };
  type BackupSelection = {
    file: string;
    name: string;
    preview: BackupPreview | null;
    error: string | null;
  };
  const selectionRequest = useRef(0);
  const [selection, setSelection] = useState<BackupSelection | null>(null);
  const [busy, setBusy] = useState(false);
  async function exportBackup() {
    setBusy(true);
    try {
      const data = await exportData();
      const url = URL.createObjectURL(new Blob([data], { type: "application/json" }));
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `chinese-learning-backup-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      try {
        await recordExportInitiated(JSON.parse(data).exportedAt);
        setMessage("Export download requested. Keep the file outside browser storage.", false);
      } catch {
        setMessage("Export download requested, but its date could not be saved. Check that you received the file.",
        );
      }
    } catch {
      setMessage("Export failed. Check browser storage and retry.");
    } finally {
      setBusy(false);
    }
  }
  async function restore() {
    if (!selection?.preview || !selection.file) return;
    setBusy(true);
    try {
      const count = await importData(selection.file, db, selection.preview.fingerprint);
      setSelection(null);
      setMessage("Restored {count} records. Existing records with the same IDs were replaced.", false, { count });
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("The backup preview is out of date")) {
        // Local overlap changed since the preview: refresh it and require a
        // fresh confirmation before applying a changed replacement set.
        await previewSelection(selection.file, selection.name);
        setMessage("The backup preview is out of date. Review the updated preview and restore again.");
      } else {
        setMessage("This backup could not be restored. Its format or records failed validation; existing data was retained.",
        );
      }
    } finally {
      setBusy(false);
    }
  }
  async function previewSelection(file: string, name: string, request = ++selectionRequest.current) {
    if (request !== selectionRequest.current) return;
    setSelection({ file, name, preview: null, error: null });
    try {
      const backup = parseBackup(file);
      const preview = await previewBackup(backup);
      if (request !== selectionRequest.current) return;
      setSelection({ file, name, preview, error: null });
    } catch (error) {
      if (request !== selectionRequest.current) return;
      setSelection({
        file,
        name,
        preview: null,
        error:
          error instanceof Error && error.message === "Backup exceeds 50 MB"
            ? "Choose a backup smaller than 50 MB."
            : "This backup could not be read. Its format or records failed validation.",
      });
    }
  }
  return (
    <>
      <div className="mb-[30px]">
        <h1>{t("Settings & your data")}</h1>
        <p className="text-muted-foreground">{t("Keep study preferences and independent backups on your terms.")}</p>
      </div>
      <InstallApp />
      <Card className="mb-[26px] block gap-0 rounded-(--radius) bg-surface p-6">
        <h2>{t("Reading preferences")}</h2>
        <AppearanceSetting />
        <LanguageSetting />
        <div className="my-[18px] flex flex-wrap items-center gap-2.5">
          <CheckboxField
            checked={preferences?.find((preference) => preference.id === "pinyin")?.value !== false}
            onCheckedChange={(checked) =>
              void db.preferences
                .put({ id: "pinyin", value: checked === true })
                .catch(() => setMessage("Preference could not be saved."))
            }
          >
            {t("Show printed pinyin")}
          </CheckboxField>
          <CheckboxField
            checked={preferences?.find((preference) => preference.id === "meanings")?.value !== false}
            onCheckedChange={(checked) =>
              void db.preferences
                .put({ id: "meanings", value: checked === true })
                .catch(() => setMessage("Preference could not be saved."))
            }
          >
            {t("Show English meanings and explanations")}
          </CheckboxField>
        </div>
        <Field label={t("Chinese text size")} htmlFor="font-size">
          <Select
            value={String(
              preferences?.find((preference) => preference.id === "fontSize")?.value ?? "regular",
            )}
            onValueChange={(value) =>
              void db.preferences
                .put({ id: "fontSize", value })
                .catch(() => setMessage("Preference could not be saved."))
            }
          >
            <SelectTrigger id="font-size">
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper" align="start">
              <SelectItem value="regular">{t("Regular")}</SelectItem>
              <SelectItem value="large">{t("Larger")}</SelectItem>
            </SelectContent>
          </Select>
        </Field>
      </Card>
      <VoiceSetting />
      <TutorSetting />
      <Card className="mb-[26px] block gap-0 rounded-(--radius) bg-surface p-6">
        <h2>{t("Cached study content")}</h2>
        <p>
          {t("Search and Express keep recently loaded content on this device for faster return visits. Cached content may remain readable after sign-out.")}
        </p>
        <p className="text-(length:--type-label) text-muted-foreground">
          {t("Up to 100 responses or 10 MiB, retained for seven days. Clearing this cache does not remove progress, preferences, or backups.")}
        </p>
        <Button
          variant="secondary"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await clearSourceCache();
              setMessage("Cached study content cleared. Your learning records were kept.", false);
            } catch {
              setMessage("Cached content could not be cleared. Check browser storage and retry.");
            } finally {
              setBusy(false);
            }
          }}
        >
          {t("Clear cached study content")}
        </Button>
      </Card>
      <h2 id="backups">{t("Export and restore")}</h2>
      <BackupStatus />
      <p className="text-(length:--type-label) text-muted-foreground">
        {t("Browser storage can be evicted. A backup includes your learning records; keep it private.")}
      </p>
      <Button onClick={() => void exportBackup()} disabled={busy}>
        {t("Export backup")}
      </Button>
      <Field
        className="my-4 [&_[data-slot=input]]:max-w-[28rem]"
        label={t("Choose a backup to restore")}
        htmlFor="backup-file"
      >
        <Input
          id="backup-file"
          type="file"
          accept="application/json,.json"
          disabled={busy}
          onChange={(event) => {
            // Invalidate pending file reads/previews as well as the visible selection.
            const request = ++selectionRequest.current;
            setSelection(null);
            const file = event.target.files?.[0];
            if (file && file.size <= 50 * 1024 * 1024)
              void file
                .text()
                .then((text) => previewSelection(text, file.name, request))
                .catch(() => {
                  if (request === selectionRequest.current) setMessage("This backup could not be read.");
                });
            else if (file) setMessage("Choose a backup smaller than 50 MB.");
          }}
        />
      </Field>
      {selection?.error ? <Alert variant="error">{t(selection.error)}</Alert> : null}
      {selection && !selection.error ? (
        <Alert variant="warning">
          <p>
            {t("Restore will merge records by ID and replace matching local records. Export your current data first if you want to retain a separate copy.")}
          </p>
          {selection.preview ? (
            <div className="my-2 overflow-x-auto">
              <p className="my-1">
                <strong>{selection.name}</strong>
              </p>
              <p className="my-1 text-(length:--type-label) text-muted-foreground">
                {t("Exported {date} · schema version {version}", {
                  date: new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" }).format(
                    new Date(selection.preview.exportedAt),
                  ),
                  version: selection.preview.schemaVersion,
                })}
              </p>
              <table className="w-full border-collapse text-(length:--type-label)">
                <thead>
                  <tr>
                    <th scope="col" className={headCellClass}>
                      {t("Records")}
                    </th>
                    <th scope="col" className={headCellClass}>
                      {t("Incoming")}
                    </th>
                    <th scope="col" className={headCellClass}>
                      {t("Additions")}
                    </th>
                    <th scope="col" className={headCellClass}>
                      {t("Replacements")}
                    </th>
                    <th scope="col" className={headCellClass}>
                      {t("Duplicate IDs")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(selection.preview.stores).map(([store, counts]) => (
                    <tr key={store}>
                      <th scope="row" className={cellClass}>
                        {store.replace(/([A-Z])/gu, " $1").toLowerCase()}
                      </th>
                      <td className={cellClass}>{counts.incoming}</td>
                      <td className={cellClass}>{counts.added}</td>
                      <td className={cellClass}>{counts.replaced}</td>
                      <td className={cellClass}>{counts.duplicates}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="my-1 text-(length:--type-label) text-muted-foreground">
                {t("{count} records will be added or replaced in total. Duplicate incoming IDs keep their last value.", { count: selection.preview.restored })}
              </p>
            </div>
          ) : (
            <p className="text-(length:--type-label) text-muted-foreground" role="status">
              {t("Reading the backup preview...")}
            </p>
          )}
          <div className="my-[18px] flex flex-wrap items-center gap-2.5">
            <Button onClick={() => void restore()} disabled={busy || !selection.preview}>
              {t("Restore selected backup")}
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                selectionRequest.current++;
                setSelection(null);
              }}
              disabled={busy}
            >
              {t("Cancel restore")}
            </Button>
          </div>
        </Alert>
      ) : null}
      {message ? (
        <Alert variant={failed ? "error" : "success"} role={failed ? undefined : "status"}>
          {t(message.key, message.params)}
        </Alert>
      ) : null}
    </>
  );
}
