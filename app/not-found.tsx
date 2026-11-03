import Link from "next/link";
import { Button } from "@/components/ui/button";
import { StudyEmpty } from "@/components/ui/StudyEmpty";
export default function NotFound() {
  return (
    <StudyEmpty>
      <h1>This content is not available</h1>
      <p>This lesson or item is not in your textbook files.</p>
      <Button asChild>
        <Link href="/lessons">Return to lessons</Link>
      </Button>
    </StudyEmpty>
  );
}
