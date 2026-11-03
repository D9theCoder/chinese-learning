"use client";
import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

/** Client-only stroke practice, loaded on demand so reading pages stay light. */
export const StrokePractice = dynamic(() => import("./StrokePractice"), {
  ssr: false,
  loading: () => (
    <div role="status">
      <p>Loading writing practice…</p>
      <Skeleton className="data-[slot=skeleton]:h-50" />
    </div>
  ),
});
