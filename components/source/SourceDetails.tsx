"use client";
import { object, text, strings, type SourceObject } from "@/lib/corpus/content";
import { T } from "@/components/ui/T";
import { useT } from "@/lib/i18n/LanguageProvider";
import { showProvenance } from "@/lib/dev/provenance";
/** The audit trail for one record. Development only (see lib/dev/provenance). */
export function SourceDetails(props: Parameters<typeof SourceAudit>[0]) {
  return showProvenance ? <SourceAudit {...props} /> : null;
}

function SourceAudit({
  source,
  verification,
  extraction,
  content,
  notes,
  id,
}: {
  source: SourceObject;
  verification?: SourceObject;
  extraction?: string;
  content?: SourceObject;
  notes?: readonly string[];
  id?: string;
}) {
  const t = useT();
  const issues = strings(verification?.issues);
  const allNotes = notes?.filter(Boolean) ?? [];
  return (
    <details className="source-details">
      <summary><T>Source & verification</T></summary>
      <dl>
        {id ? (
          <>
            <dt><T>Canonical ID</T></dt>
            <dd>{id}</dd>
          </>
        ) : null}
        <dt><T>PDF page</T></dt>
        <dd>
          {String(source.pdf_page ?? source.pdf_page_start ?? t("Not supplied"))}
          {source.pdf_page_end && source.pdf_page_end !== source.pdf_page_start
            ? ` to ${source.pdf_page_end}`
            : ""}
        </dd>
        <dt><T>Printed page</T></dt>
        <dd>
          {String(
            source.printed_page ?? source.printed_page_start ?? t("Not supplied"),
          )}
          {source.printed_page_end &&
          source.printed_page_end !== source.printed_page_start
            ? ` to ${source.printed_page_end}`
            : ""}
        </dd>
        {extraction ? (
          <>
            <dt><T>Extraction</T></dt>
            <dd>{extraction.replaceAll("_", " ")}</dd>
          </>
        ) : null}
        {verification ? (
          <>
            <dt><T>Recorded status</T></dt>
            <dd>
              {text(verification.status)?.replaceAll("_", " ") ??
                t("Not supplied")}
            </dd>
            <dt><T>Origin</T></dt>
            <dd>{text(verification.source_origin) ?? t("Not supplied")}</dd>
          </>
        ) : null}
      </dl>
      {content ? <AudioNotice content={content} /> : null}
      {allNotes.length ? (
        <ul>
          {allNotes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      ) : null}
      {issues.length ? (
        <ul>
          {issues.map((issue) => (
            <li key={issue}>{issue}</li>
          ))}
        </ul>
      ) : null}
    </details>
  );
}
function AudioNotice({ content }: { content: SourceObject }) {
  const audio = object(content.audio);
  if (!content.track_indicator && !audio.track_indicator) return null;
  return (
    <p className="small muted">
      <T>Audio track</T> {String(audio.track_indicator ?? content.track_indicator)}:{" "}
      {audio.available === true
        ? "playback is unavailable until a licensed asset is configured."
        : "not included in the supplied source."}
    </p>
  );
}
