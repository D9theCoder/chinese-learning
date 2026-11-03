import { Suspense } from "react";
import { WritingPage } from "@/components/writing/WritingPage";
import { Skeleton } from "@/components/ui/skeleton";
export const metadata = { title: "Writing practice" };
export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="data-[slot=skeleton]:h-50" />}>
      <WritingPage />
    </Suspense>
  );
}
