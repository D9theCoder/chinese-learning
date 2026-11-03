"use client";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { StudyAlert } from "@/components/ui/study-alert";
import { dismissBackupReminder, useBackupStatus } from "@/lib/storage/backup-status";

export function BackupStatus({ reminder = false }: { reminder?: boolean }) {
  const status = useBackupStatus();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (status === undefined || (reminder && !status?.remind)) return null;
  if (status === null) return <StudyAlert variant="error">Export history could not be read. Check browser storage.</StudyAlert>;
  const lastExport = status.lastExportAt
    ? `Last export on this browser: ${new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(status.lastExportAt))}.`
    : "No export has been recorded on this browser.";
  const changes = <><strong>{status.changed}</strong> study records created or updated {status.lastExportAt ? "since that export" : "so far"}. An export records a download request; keep the file somewhere safe.</>;
  if (!reminder) return <div className="backup-status" role="status"><p>{lastExport}</p><p className="small muted">{changes}</p></div>;
  return <>
    <section className="backup-notice" role="status" aria-labelledby="backup-notice-title">
      <div className="backup-notice-copy">
        <h2 id="backup-notice-title">Keep a copy of your study records</h2>
        <p>{lastExport}</p>
        <p>{changes}</p>
      </div>
      <div className="study-inline-actions">
        <Button asChild><Link href="/settings#backups">Export a backup</Link></Button>
        <Button variant="ghost" disabled={busy} onClick={async () => {
          setBusy(true);
          try { await dismissBackupReminder(); setError(""); }
          catch { setError("Could not dismiss the reminder. Check browser storage and retry."); }
          finally { setBusy(false); }
        }}>Remind me in a week</Button>
      </div>
    </section>
    {error ? <StudyAlert variant="error">{error}</StudyAlert> : null}
  </>;
}
