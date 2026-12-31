"use client";
import { StudyAlert } from "@/components/ui/study-alert";
import { T } from "@/components/ui/T";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { useBackupStatus } from "@/lib/backup/status";

export function BackupStatus() {
  const { t, language } = useLanguage();
  const status = useBackupStatus();
  if (status === undefined) return null;
  if (status === null)
    return <StudyAlert variant="error">{t("Export history could not be read. Check that this browser allows site data.")}</StudyAlert>;
  const lastExport = status.lastExportAt
    ? t("Last backup from this browser: {date}.", { date: new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" }).format(new Date(status.lastExportAt)) })
    : t("No backup exported from this browser yet.");
  const one = status.changed === 1;
  const changes = status.lastExportAt
    ? one
      ? "**{count}** study record added or changed since then. The date is when the download started, so check that you have the file."
      : "**{count}** study records added or changed since then. The date is when the download started, so check that you have the file."
    : one
      ? "**{count}** study record on this device."
      : "**{count}** study records on this device.";
  return (
    <div className="my-4" role="status">
      <p>{lastExport}</p>
      <p className="text-(length:--type-label) text-muted-foreground"><T params={{ count: status.changed }} strong="">{changes}</T></p>
    </div>
  );
}
