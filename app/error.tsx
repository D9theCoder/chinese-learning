"use client";
import { Button } from "@/components/ui/button";
export default function ErrorPage({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <div className="empty">
      <h1>This page could not be opened</h1>
      <p>Check the private corpus connection, or open a downloaded lesson.</p>
      <div className="toolbar">
        <Button onClick={reset}>Try again</Button>
        <Button asChild variant="secondary">
          <a href="/study">Open downloaded study</a>
        </Button>
      </div>
    </div>
  );
}
