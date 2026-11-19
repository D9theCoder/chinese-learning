"use client";
import { StudyAlert } from "@/components/ui/study-alert";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { useBackupStatus } from "@/lib/backup/status";

export function BackupStatus() {
  const { t, language } = useLanguage();
  const status = useBackupStatus();
  if (status === undefined) return null;
  if (status === null)
    return <StudyAlert variant="error">{t("Export history could not be read. Check browser storage.")}</StudyAlert>;
  const lastExport = status.lastExportAt
    ? t("Last export on this browser: {date}.", { date: new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" }).format(new Date(status.lastExportAt)) })
    : t("No export has been recorded on this browser.");
  const changes = () => (
    <>
      <strong>{status.changed}</strong>{" "}
      {t(status.lastExportAt
        ? "study records created or updated since that export. An export records a download request; keep the file somewhere safe."
        : "study records created or updated so far. An export records a download request; keep the file somewhere safe.")}
    </>
  );
  return (
    <div className="my-4" role="status">
      <p>{lastExport}</p>
      <p className="text-(length:--type-label) text-muted-foreground">{changes()}</p>
    </div>
  );
}
