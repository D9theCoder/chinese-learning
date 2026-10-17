import { ReviewPage } from "@/components/review/ReviewPage";
export default async function Page({ searchParams }: { searchParams: Promise<{ kind?: string; mode?: string }> }) {
  const query = await searchParams;
  const kind = query.kind === "writing" || query.kind === "recognition" || query.kind === "all" ? query.kind : undefined;
  return <ReviewPage initialKind={kind} initialWritingMode={query.mode === "recall" ? "recall" : "guided"} />;
}
export const metadata = { title: "Vocabulary review" };
