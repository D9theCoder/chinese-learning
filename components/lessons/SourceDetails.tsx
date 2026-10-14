import { object, text, strings, type SourceObject } from "@/lib/corpus/content";
export function SourceDetails({
  source,
  verification,
  extraction,
  content,
  id,
}: {
  source: SourceObject;
  verification?: SourceObject;
  extraction?: string;
  content?: SourceObject;
  id?: string;
}) {
  const issues = strings(verification?.issues);
  return (
    <details className="source-details">
      <summary>Source &amp; verification</summary>
      <dl>
        {id ? (
          <>
            <dt>Canonical ID</dt>
            <dd>{id}</dd>
          </>
        ) : null}
        <dt>PDF page</dt>
        <dd>
          {String(source.pdf_page ?? source.pdf_page_start ?? "Not supplied")}
          {source.pdf_page_end && source.pdf_page_end !== source.pdf_page_start
            ? ` to ${source.pdf_page_end}`
            : ""}
        </dd>
        <dt>Printed page</dt>
        <dd>
          {String(
            source.printed_page ?? source.printed_page_start ?? "Not supplied",
          )}
          {source.printed_page_end &&
          source.printed_page_end !== source.printed_page_start
            ? ` to ${source.printed_page_end}`
            : ""}
        </dd>
        {extraction ? (
          <>
            <dt>Extraction</dt>
            <dd>{extraction.replaceAll("_", " ")}</dd>
          </>
        ) : null}
        {verification ? (
          <>
            <dt>Recorded status</dt>
            <dd>
              {text(verification.status)?.replaceAll("_", " ") ??
                "Not supplied"}
            </dd>
            <dt>Origin</dt>
            <dd>{text(verification.source_origin) ?? "Not supplied"}</dd>
          </>
        ) : null}
      </dl>
      {content ? <AudioNotice content={content} /> : null}
      {issues.length ? (
        <ul>
          {issues.map((issue) => (
            <li key={issue}>{issue}</li>
          ))}
        </ul>
      ) : null}
      <p>
        Source labels are retained as recorded. Structural validation does not
        independently establish transcription accuracy.
      </p>
    </details>
  );
}
export function AudioNotice({ content }: { content: SourceObject }) {
  const audio = object(content.audio);
  if (!content.track_indicator && !audio.track_indicator) return null;
  return (
    <p className="small muted">
      Audio track {String(audio.track_indicator ?? content.track_indicator)}:{" "}
      {audio.available === true
        ? "playback is unavailable until a licensed asset is configured."
        : "not included in the supplied source."}
    </p>
  );
}
