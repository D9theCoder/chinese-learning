"use client";
import { Button } from "@/components/ui/button";
import { T } from "@/components/ui/T";
import { StudyEmpty } from "@/components/ui/StudyEmpty";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <StudyEmpty mascot>
      <h1><T>This page could not be opened</T></h1>
      <p><T>Check that your textbook files are available, then try again.</T></p>
      <Button onClick={reset}><T>Try again</T></Button>
    </StudyEmpty>
  );
}
