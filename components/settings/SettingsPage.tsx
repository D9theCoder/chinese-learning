"use client";
import { useEffect, useRef, useState, type ComponentType } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { celebrationLevels, readPreference, savePreference, useAppPreferences, writingGoals, type Celebrations, type PreferenceId } from "@/lib/storage/preferences";
import { autoQueueEnabled, setAutoQueueEnabled } from "@/lib/review/queue-hints.client";
import { difficultyLabels } from "@/lib/quiz/labels";
import { quizDifficulties, quizLengths, quizLives } from "@/lib/quiz/types";
import { MAX_BACKUP_BYTES } from "@/lib/backup/limits";
import { db } from "@/lib/storage/db.client";
import type { BackupPreview } from "@/lib/backup/backup";
import { Button } from "@/components/ui/button";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SettingGroup, SettingRow } from "@/components/ui/setting-row";
import { SlidingGroup } from "@/components/ui/sliding-group";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Icon } from "@/components/layout/Icon";
import { ArrowLeftIcon, BookIcon, ChevronRightIcon, DownloadIcon, MessagesIcon, ReviewIcon, SpeakerIcon, ViewIcon, type IconProps } from "@/components/icons";
import { InstallApp } from "@/components/offline/InstallApp";
import { AppearanceSetting } from "./AppearanceSetting";
import { VoiceSetting } from "./VoiceSetting";
import { AudioCredits } from "./AudioCredits";
import { tutorEnabled } from "@/lib/tutor/enabled";
import { LanguageSetting } from "./LanguageSetting";
import type { Params } from "@/lib/i18n";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { clearSourceCache } from "@/lib/storage/source-cache";

// The router prefetches this page from every screen, so the backup code and its
// schema library load only once Settings is actually shown or used.
const BackupStatus = dynamic(() => import("./BackupStatus").then((module) => module.BackupStatus));
const loadBackup = () => import("@/lib/backup/backup");
// The tutor is off in most builds; its settings load only where the section renders.
const TutorSetting = dynamic(() => import("./TutorSetting").then((module) => module.TutorSetting));
const cellClass = "border border-border px-2 py-1.5 text-left";
const headCellClass = `${cellClass} font-semibold text-muted-foreground`;
type SectionMeta = { id: string; label: string; icon: ComponentType<IconProps> };
const baseSections: readonly SectionMeta[] = [
  { id: "reading", label: "Reading", icon: BookIcon },
  { id: "study", label: "Study", icon: ReviewIcon },
  { id: "sound", label: "Sound", icon: SpeakerIcon },
  { id: "appearance", label: "Appearance", icon: ViewIcon },
  { id: "data", label: "Data", icon: DownloadIcon },
];
// The tutor section only exists in builds that enable it.
const sections: readonly SectionMeta[] = tutorEnabled
  ? [...baseSections.slice(0, 4), { id: "tutor", label: "AI tutor", icon: MessagesIcon }, baseSections[4]]
  : baseSections;
// Old in-page anchors map to the section that holds their target.
const anchorSection: Record<string, string> = { backups: "data" };
const phoneQuery = "(max-width: 759px)";
const celebrationLabels: Record<Celebrations, string> = { full: "Full", subtle: "Subtle", off: "Off" };

/** Two to four exclusive options: a small segmented control. */
function Segmented<V extends string | number>({
  labelledBy,
  value,
  options,
  onChange,
}: {
  labelledBy: string;
  value: V;
  options: readonly { value: V; label: string }[];
  onChange: (value: V) => void;
}) {
  return (
    <SlidingGroup segmented data-size="sm" role="group" aria-labelledby={labelledBy}>
      {options.map((option) => (
        <Button key={String(option.value)} variant="secondary" aria-pressed={value === option.value} onClick={() => onChange(option.value)}>
          {option.label}
        </Button>
      ))}
    </SlidingGroup>
  );
}

type QuizSetupValue = { difficulty?: string; length?: number; lives?: number } & Record<string, unknown>;

/** The quiz setup's difficulty, length and lanterns, read from and written to the saved `quiz-setup`. */
function QuizDefaults({ onSaved, onFailed }: { onSaved: () => void; onFailed: () => void }) {
  const t = useLanguage().t;
  const stored = useLiveQuery(async () => {
    try {
      const raw = await readPreference("quiz-setup");
      return typeof raw === "string" ? (JSON.parse(raw) as QuizSetupValue) : {};
    } catch {
      return {};
    }
  }, []);
  const setup: QuizSetupValue = stored ?? {};
  async function change(patch: QuizSetupValue) {
    try {
      const raw = await readPreference("quiz-setup");
      const current = typeof raw === "string" ? (JSON.parse(raw) as QuizSetupValue) : {};
      await savePreference("quiz-setup", JSON.stringify({ ...current, ...patch }));
      onSaved();
    } catch {
      onFailed();
    }
  }
  return (
    <>
      <SettingRow label={t("Quiz difficulty")} hint={t("Where a new quiz starts.")} labelId="setting-quiz-difficulty">
        <Segmented
          labelledBy="setting-quiz-difficulty"
          value={quizDifficulties.find((level) => level === setup.difficulty) ?? "medium"}
          options={quizDifficulties.map((level) => ({ value: level, label: t(difficultyLabels[level]) }))}
          onChange={(difficulty) => void change({ difficulty })}
        />
      </SettingRow>
      <SettingRow label={t("Quiz length")} labelId="setting-quiz-length">
        <Segmented
          labelledBy="setting-quiz-length"
          value={quizLengths.find((length) => length === setup.length) ?? 10}
          options={quizLengths.map((length) => ({ value: length, label: String(length) }))}
          onChange={(length) => void change({ length })}
        />
      </SettingRow>
      <SettingRow label={t("Quiz lanterns")} labelId="setting-quiz-lives">
        <Segmented
          labelledBy="setting-quiz-lives"
          value={quizLives.find((lives) => lives === setup.lives) ?? 5}
          options={quizLives.map((lives) => ({ value: lives, label: lives === 5 ? t("5, relaxed") : t("3, strict") }))}
          onChange={(lives) => void change({ lives })}
        />
      </SettingRow>
    </>
  );
}

export function SettingsPage() {
  const { t, language } = useLanguage();
  const router = useRouter();
  const requested = useSearchParams().get("section");
  const active = sections.find((section) => section.id === requested)?.id ?? null;
  const previous = useRef<string | null | undefined>(undefined);
  // Phones show one section at a time: focus follows the navigation (the
  // heading on open, the list row on return). The first render never moves focus.
  useEffect(() => {
    const before = previous.current;
    previous.current = active;
    if (before === undefined || before === active || !window.matchMedia(phoneQuery).matches) return;
    if (active) {
      const heading = document.getElementById(`${active}-title`);
      heading?.setAttribute("tabindex", "-1");
      heading?.focus();
    } else if (before) {
      document.querySelector<HTMLElement>(`[data-settings-link="${before}"]`)?.focus();
    }
  }, [active]);
  // Links such as /settings#backups from before sections had their own URL.
  useEffect(() => {
    const anchor = window.location.hash.slice(1);
    const target = anchorSection[anchor] ?? anchor;
    if (!requested && sections.some((section) => section.id === target))
      router.replace(`/settings?section=${target}${anchor === target ? "" : `#${anchor}`}`);
  }, [requested, router]);
  const preferences = useAppPreferences();
  const [message, setMessageText] = useState<{ key: string; params?: Params; failed: boolean; serial: number } | null>(null);
  const serial = useRef(0);
  const setMessage = (value: string, error = true, params?: Params) =>
    setMessageText({ key: value, params, failed: error, serial: ++serial.current });
  // A saved preference is a passing toast; failures stay until dismissed.
  useEffect(() => {
    if (!message || message.failed) return;
    const timer = setTimeout(() => setMessageText((current) => (current?.serial === message.serial ? null : current)), 3200);
    return () => clearTimeout(timer);
  }, [message]);
  const [autoQueue, setAutoQueue] = useState(true);
  useEffect(() => {
    // Read after mount: the setting lives in this browser's storage.
    const timer = setTimeout(() => setAutoQueue(autoQueueEnabled()), 0);
    return () => clearTimeout(timer);
  }, []);
  const fileInput = useRef<HTMLInputElement>(null);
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
      const { exportData } = await loadBackup();
      const { text, exportedAt } = await exportData();
      const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `chinese-learning-backup-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      try {
        const { recordExportInitiated } = await import("@/lib/backup/status");
        await recordExportInitiated(exportedAt);
        setMessage("Backup download started. Keep the file somewhere safe.", false);
      } catch {
        setMessage("Backup download started, but its date could not be saved. Check that you have the file.",
        );
      }
    } catch {
      setMessage("Export failed. Check that this browser can save site data, then retry.");
    } finally {
      setBusy(false);
    }
  }
  async function restore() {
    if (!selection?.preview || !selection.file) return;
    setBusy(true);
    let backup: Awaited<ReturnType<typeof loadBackup>> | undefined;
    try {
      backup = await loadBackup();
      const count = await backup.importData(selection.file, db, selection.preview.fingerprint);
      setSelection(null);
      setMessage("Restored {count} records. Matching records on this device were replaced.", false, { count });
    } catch (error) {
      if (backup && error instanceof backup.BackupError && error.reason === "stale-preview") {
        // Local overlap changed since the preview: refresh it and require a
        // fresh confirmation before applying a changed replacement set.
        await previewSelection(selection.file, selection.name);
        setMessage("Your data changed after this preview, so nothing was restored. Check the new preview, then restore again.");
      } else {
        setMessage("This backup could not be restored. The data on this device is unchanged.",
        );
      }
    } finally {
      setBusy(false);
    }
  }
  async function previewSelection(file: string, name: string, request = ++selectionRequest.current) {
    if (request !== selectionRequest.current) return;
    setSelection({ file, name, preview: null, error: null });
    let backup: Awaited<ReturnType<typeof loadBackup>> | undefined;
    try {
      backup = await loadBackup();
      const preview = await backup.previewBackup(backup.parseBackup(file));
      if (request !== selectionRequest.current) return;
      setSelection({ file, name, preview, error: null });
    } catch (error) {
      if (request !== selectionRequest.current) return;
      setSelection({
        file,
        name,
        preview: null,
        error:
          backup && error instanceof backup.BackupError && error.reason === "too-large"
            ? "Choose a backup smaller than 50 MB."
            : "This file is not a valid backup.",
      });
    }
  }
  const previewTable = selection?.preview ? (
    <div className="overflow-x-auto">
      <p className="my-1">
        <strong>{selection.name}</strong>
      </p>
      <p className="my-1 text-(length:--type-label) text-muted-foreground">
        {t("Exported {date} · format {version}", {
          date: new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" }).format(
            new Date(selection.preview.exportedAt),
          ),
          version: selection.preview.schemaVersion,
        })}
      </p>
      <table className="w-full border-collapse text-(length:--type-label)">
        <thead>
          <tr>
            <th scope="col" className={headCellClass}>{t("Records")}</th>
            <th scope="col" className={headCellClass}>{t("In backup")}</th>
            <th scope="col" className={headCellClass}>{t("New")}</th>
            <th scope="col" className={headCellClass}>{t("Replaced")}</th>
            <th scope="col" className={headCellClass}>{t("Repeated")}</th>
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
        {t("{count} records will be added or replaced. If a record is repeated in the backup, the last copy is used.", { count: selection.preview.restored })}
      </p>
    </div>
  ) : null;
  const save = <K extends PreferenceId>(id: K, value: Parameters<typeof savePreference<K>>[1]) =>
    void savePreference(id, value)
      .then(() => setMessage("Saved.", false))
      .catch(() => setMessage("Preference could not be saved."));
  return (
    <div className="settings-page">
      <h1 className="settings-title">{t("Settings & your data")}</h1>
      <div className="settings-layout" data-section={active ?? "list"}>
        <nav className="settings-sections" aria-label={t("Settings sections")}>
          <ul>
            {sections.map((section) => (
              <li key={section.id}>
                <Link href={`/settings?section=${section.id}`} data-settings-link={section.id} prefetch={false}>
                  <section.icon size={22} aria-hidden="true" />
                  <span>{t(section.label)}</span>
                  <ChevronRightIcon size={20} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="settings-groups min-w-0">
          <Link href="/settings" className="settings-back" prefetch={false}>
            <ArrowLeftIcon size={20} aria-hidden="true" />
            <span>{t("All settings")}</span>
          </Link>
          <SettingGroup id="reading" title={t("Reading")}>
            <SettingRow label={t("Lesson layout")} hint={t("Slides you page through, or the whole lesson on one page.")} labelId="setting-layout">
              <Segmented
                labelledBy="setting-layout"
                value={preferences?.readerLayout ?? "paged"}
                options={[{ value: "paged", label: t("Paged") }, { value: "full", label: t("Full page") }]}
                onChange={(value) => save("readerLayout", value)}
              />
            </SettingRow>
            <SettingRow label={t("Show pinyin")} hint={t("Printed pinyin above or beside the Chinese.")} labelId="setting-pinyin" htmlFor="setting-pinyin-control">
              <Switch id="setting-pinyin-control" checked={preferences?.pinyin !== false} onCheckedChange={(checked) => save("pinyin", checked)} />
            </SettingRow>
            <SettingRow label={t("Show meanings")} hint={t("English meanings and explanations.")} labelId="setting-meanings" htmlFor="setting-meanings-control">
              <Switch id="setting-meanings-control" checked={preferences?.meanings !== false} onCheckedChange={(checked) => save("meanings", checked)} />
            </SettingRow>
            <SettingRow label={t("Chinese text size")} labelId="setting-size">
              <Segmented
                labelledBy="setting-size"
                value={preferences?.fontSize ?? "regular"}
                options={[{ value: "regular", label: t("Regular") }, { value: "large", label: t("Larger") }]}
                onChange={(value) => save("fontSize", value)}
              />
            </SettingRow>
            <SettingRow label={t("Tone colours in pinyin")} hint={t("Colour each syllable by its printed tone mark.")} labelId="setting-tones" htmlFor="setting-tones-control">
              <Switch id="setting-tones-control" checked={preferences?.toneColors !== false} onCheckedChange={(checked) => save("toneColors", checked)} />
            </SettingRow>
            <SettingRow label={t("Open lessons where I left off")} hint={t("Continue links return to the last section you studied.")} labelId="setting-resume" htmlFor="setting-resume-control">
              <Switch id="setting-resume-control" checked={preferences?.resumeLessons !== false} onCheckedChange={(checked) => save("resumeLessons", checked)} />
            </SettingRow>
          </SettingGroup>

          <SettingGroup id="study" title={t("Study")}>
            <SettingRow label={t("Add words to review automatically")} hint={t("From quiz and exercise mistakes, flags, handwriting mistakes and lessons you study.")} labelId="setting-queue" htmlFor="setting-queue-control">
              <Switch
                id="setting-queue-control"
                checked={autoQueue}
                onCheckedChange={(checked) => {
                  setAutoQueueEnabled(checked);
                  setAutoQueue(checked);
                  setMessage("Saved.", false);
                }}
              />
            </SettingRow>
            <SettingRow label={t("Daily writing goal")} hint={t("Characters to finish each day.")} labelId="setting-goal">
              <Segmented
                labelledBy="setting-goal"
                value={preferences?.writingGoal ?? 5}
                options={writingGoals.map((goal) => ({ value: goal, label: String(goal) }))}
                onChange={(value) => save("writingGoal", value)}
              />
            </SettingRow>
            <QuizDefaults onSaved={() => setMessage("Saved.", false)} onFailed={() => setMessage("Preference could not be saved.")} />
            <SettingRow label={t("Ge-chan notes")} hint={t("Fun fact, study tips and quiz clues from Ge-chan.")} labelId="setting-funfact" htmlFor="setting-funfact-control">
              <Switch id="setting-funfact-control" checked={preferences?.funFact !== false} onCheckedChange={(checked) => save("funFact", checked)} />
            </SettingRow>
          </SettingGroup>

          <SettingGroup id="sound" title={t("Sound")}>
            <VoiceSetting />
            <SettingRow label={t("Play a word when its sheet opens")} hint={t("Uses the device voice above.")} labelId="setting-autoplay" htmlFor="setting-autoplay-control">
              <Switch id="setting-autoplay-control" checked={preferences?.autoPlayWord === true} onCheckedChange={(checked) => save("autoPlayWord", checked)} />
            </SettingRow>
            <SettingRow label={t("Sound effects")} hint={t("Chimes and cues in Express Learn.")} labelId="setting-sound-effects" htmlFor="setting-sound-effects-control">
              <Switch id="setting-sound-effects-control" checked={preferences?.soundEffects !== false} onCheckedChange={(checked) => save("soundEffects", checked)} />
            </SettingRow>
            <AudioCredits />
          </SettingGroup>

          <SettingGroup id="appearance" title={t("Appearance")}>
            <AppearanceSetting />
            <LanguageSetting />
            <SettingRow label={t("Celebrations")} hint={t("Confetti and icon motion. Your device's reduce-motion setting always wins.")} labelId="setting-celebrations">
              <Segmented
                labelledBy="setting-celebrations"
                value={preferences?.celebrations ?? "full"}
                options={celebrationLevels.map((level) => ({ value: level, label: t(celebrationLabels[level]) }))}
                onChange={(value) => save("celebrations", value)}
              />
            </SettingRow>
          </SettingGroup>

          {tutorEnabled ? <TutorSetting /> : null}

          <SettingGroup id="data" title={t("Data")}>
            <InstallApp variant="row" />
            <SettingRow
              label={t("Saved for offline")}
              hint={t("Search and Express pages you opened, kept for up to seven days for offline use. Clearing them keeps your progress and settings.")}
            >
              <Button
                variant="secondary"
                disabled={busy}
                aria-label={t("Clear pages saved for offline")}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await clearSourceCache();
                    setMessage("Offline pages cleared. Your learning records were kept.", false);
                  } catch {
                    setMessage("Offline pages could not be cleared. Check that this browser can save site data, then retry.");
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {t("Clear")}
              </Button>
            </SettingRow>
            <div id="backups" className="settings-backup">
              <SettingRow
                label={t("Backup")}
                hint={t("Your browser can delete this data. A backup holds your learning records, so keep the file private.")}
              >
                <Button variant="secondary" onClick={() => void exportBackup()} disabled={busy} aria-label={t("Export backup")}>
                  {t("Export")}
                </Button>
                <Button variant="secondary" onClick={() => fileInput.current?.click()} disabled={busy}>
                  {t("Restore")}
                </Button>
                <Input
                  ref={fileInput}
                  id="backup-file"
                  className="sr-only w-px! h-px!"
                  type="file"
                  accept="application/json,.json"
                  aria-label={t("Choose a backup to restore")}
                  tabIndex={-1}
                  disabled={busy}
                  onChange={(event) => {
                    const request = ++selectionRequest.current;
                    setSelection(null);
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file && file.size <= MAX_BACKUP_BYTES)
                      void file
                        .text()
                        .then((text) => previewSelection(text, file.name, request))
                        .catch(() => {
                          if (request === selectionRequest.current) setMessage("This backup could not be read.");
                        });
                    else if (file) setMessage("Choose a backup smaller than 50 MB.");
                  }}
                />
              </SettingRow>
              <BackupStatus />
            </div>
          </SettingGroup>
        </div>
      </div>

      <Dialog
        open={selection !== null}
        onOpenChange={(open) => {
          if (open) return;
          selectionRequest.current++;
          setSelection(null);
        }}
      >
        <DialogContent className="settings-restore">
          <DialogHeader>
            <DialogTitle>{t("Restore a backup")}</DialogTitle>
            <DialogDescription>
              {t("Restoring adds the backup's records to this device and replaces the ones that match. Export first if you want to keep a copy of what is here now.")}
            </DialogDescription>
          </DialogHeader>
          {selection?.error ? (
            <Alert variant="error">{t(selection.error)}</Alert>
          ) : previewTable ?? (
            <p className="text-(length:--type-label) text-muted-foreground" role="status">
              {t("Reading the backup…")}
            </p>
          )}
          <DialogFooter>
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
            {selection?.error ? null : (
              <Button onClick={() => void restore()} disabled={busy || !selection?.preview}>
                {t("Restore this backup")}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {message ? (
        <div
          key={message.serial}
          className="settings-toast"
          data-failed={message.failed ? "" : undefined}
          role={message.failed ? "alert" : "status"}
        >
          {t(message.key, message.params)}
          {message.failed ? (
            <Button variant="ghost" size="icon" aria-label={t("Dismiss")} onClick={() => setMessageText(null)}>
              <Icon name="close" size={18} />
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
