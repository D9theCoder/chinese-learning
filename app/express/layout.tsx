import type { ReactNode } from "react";
import { WorldStageHost } from "@/components/express/world/stage/WorldStageHost";

/** Express keeps one living sky behind its world screens across navigations. */
export default function ExpressLayout({ children }: { children: ReactNode }) {
  return <WorldStageHost>{children}</WorldStageHost>;
}
