"use client";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";
export default function ErrorPage({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <Empty className="study-empty">
      <h1>This page could not be opened</h1>
      <p>Check that your textbook files are available, then try again.</p>
      <Button onClick={reset}>Try again</Button>
    </Empty>
  );
}
