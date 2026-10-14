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
      <p>
        Check that your textbook files are available, or open a downloaded
        lesson.
      </p>
      <div className="toolbar">
        <Button onClick={reset}>Try again</Button>
        <Button asChild variant="secondary">
          <a href="/study">Open downloaded study</a>
        </Button>
      </div>
    </Empty>
  );
}
