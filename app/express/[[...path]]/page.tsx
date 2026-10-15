import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ExpressPage, ExpressLoading } from "@/components/express/ExpressPage";

export const metadata = { title: "Express Learn" };
export default async function Page({ params }: { params: Promise<{ path?: string[] }> }) {
  const path = (await params).path ?? [];
  if (path.length > 3 || (path.length && !["words", "grammar", "topics"].includes(path[0])) ||
    (path[0] === "words" && path.length === 2)) notFound();
  return <Suspense fallback={<ExpressLoading />}><ExpressPage key={path.join("/")} path={path} /></Suspense>;
}
