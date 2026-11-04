import { T } from "@/components/ui/T";
import { Skeleton } from "@/components/ui/skeleton";
export default function Loading() {
  return (
    <div role="status">
      <Skeleton style={{ width: "55%" }} />
      <Skeleton style={{ width: "80%" }} />
      <Skeleton className="data-[slot=skeleton]:h-50" />
      <span className="small muted"><T>Loading your study page…</T></span>
    </div>
  );
}
