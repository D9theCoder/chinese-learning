import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";
export default function NotFound() {
  return (
    <Empty className="study-empty">
      <h1>This content is not available</h1>
      <p>This lesson or item is not in your textbook files.</p>
      <Button asChild>
        <Link href="/lessons">Return to lessons</Link>
      </Button>
    </Empty>
  );
}
