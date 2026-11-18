import Link from "next/link";
import { Button } from "@/components/ui/button";
import { T } from "@/components/ui/T";
import { StudyEmpty } from "@/components/ui/StudyEmpty";
export default function NotFound() {
  return (
    <StudyEmpty mascot>
      <h1><T>This content is not available</T></h1>
      <p><T>This lesson or item could not be found in your course materials.</T></p>
      <Button asChild>
        <Link href="/lessons"><T>Return to lessons</T></Link>
      </Button>
    </StudyEmpty>
  );
}
