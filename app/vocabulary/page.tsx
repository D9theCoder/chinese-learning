import { Suspense } from "react";
import { SearchPage } from "@/components/vocabulary/SearchPage";
import { Skeleton } from "@/components/ui/skeleton";

// Render URL-backed search from the incoming request. Matching source records
// are fetched through the private API after the client is ready.
export const dynamic = "force-dynamic";
export const metadata = { title: "Explore the source" };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-[200px]" />}>
      <SearchPage />
    </Suspense>
  );
}
