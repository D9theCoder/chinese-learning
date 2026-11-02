import { ReviewPage } from "@/components/review/ReviewPage";
export default async function Page({ searchParams }: { searchParams: Promise<{ kind?: string; mode?: string }> }) {
  const query = await searchParams;
  const kind = query.kind === "writing" || query.kind === "recognition" || query.kind === "all" ? query.kind : undefined;
  const mode = query.mode === "recall" ? "recall" : "guided";
  // Client navigation to a different review URL starts from that URL's filters.
  return <ReviewPage key={`${kind ?? ""}:${mode}`} initialKind={kind} initialWritingMode={mode} />;
}
export const metadata = { title: "Vocabulary review" };
