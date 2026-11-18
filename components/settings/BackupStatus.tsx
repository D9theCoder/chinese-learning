"use client";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { StudyAlert } from "@/components/ui/study-alert";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { dismissBackupReminder, useBackupStatus } from "@/lib/backup/status";

const noticeActionsClass =
  "flex flex-col items-stretch justify-center gap-1.5 border-l border-border dark:border-control-edge bg-background px-6 py-5 max-md:flex-row max-md:flex-wrap max-md:border-l-0 max-md:border-t max-md:px-[18px] max-md:py-3";

export function BackupStatus({ reminder = false }: { reminder?: boolean }) {
  const { t, language } = useLanguage();
  const status = useBackupStatus();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (status === undefined || (reminder && !status?.remind)) return null;
  if (status === null)
    return <StudyAlert variant="error">{t("Export history could not be read. Check browser storage.")}</StudyAlert>;
  const lastExport = status.lastExportAt
    ? t("Last export on this browser: {date}.", { date: new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" }).format(new Date(status.lastExportAt)) })
    : t("No export has been recorded on this browser.");
  const changes = (strongClass?: string) => (
    <>
      <strong className={strongClass}>{status.changed}</strong>{" "}
      {t(status.lastExportAt
        ? "study records created or updated since that export. An export records a download request; keep the file somewhere safe."
        : "study records created or updated so far. An export records a download request; keep the file somewhere safe.")}
    </>
  );
  if (!reminder)
    return (
      <div className="my-4" role="status">
        <p>{lastExport}</p>
        <p className="text-(length:--type-label) text-muted-foreground">{changes()}</p>
      </div>
    );
  return (
    <>
      <section
        className="my-6 grid grid-cols-1 items-stretch overflow-hidden rounded-(--radius) border border-border dark:border-control-edge bg-surface md:grid-cols-[minmax(0,1fr)_auto]"
        role="status"
        aria-labelledby="backup-notice-title"
      >
        <div className="min-w-0 px-[18px] pt-[18px] pb-4 md:px-6 md:pt-5 md:pb-[22px]">
          <h2 id="backup-notice-title" className="m-0 text-(length:--type-section) text-primary">
            {t("Keep a copy of your study records")}
          </h2>
          <p className="text-foreground">{lastExport}</p>
          <p className="mt-1 text-muted-foreground">{changes("tabular-nums text-foreground")}</p>
        </div>
        <div className={noticeActionsClass}>
          <Button asChild>
            <Link href="/settings?section=data#backups">{t("Export a backup")}</Link>
          </Button>
          <Button
            variant="ghost"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await dismissBackupReminder();
                setError("");
              } catch {
                setError(t("Could not dismiss the reminder. Check browser storage and retry."));
              } finally {
                setBusy(false);
              }
            }}
          >
            {t("Remind me in a week")}
          </Button>
        </div>
      </section>
      {error ? <StudyAlert variant="error">{error}</StudyAlert> : null}
    </>
  );
}
