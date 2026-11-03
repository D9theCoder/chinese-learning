import type { ComponentProps } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function WordListCard({ className, ...props }: ComponentProps<typeof Card>) {
  return <Card className={cn("data-[slot=card]:block data-[slot=card]:py-0 data-[slot=card]:px-5 data-[slot=card]:gap-0 max-[420px]:data-[slot=card]:px-3", className)} {...props} />;
}
