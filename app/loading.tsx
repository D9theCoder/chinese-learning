import { Skeleton } from "@/components/ui/skeleton";
export default function Loading() {
  return (
    <div role="status" aria-label="Loading your study page">
      <Skeleton style={{ width: "55%" }} />
      <Skeleton style={{ width: "80%" }} />
      <Skeleton className="large" />
      <span className="small muted">Loading your study page…</span>
    </div>
  );
}
