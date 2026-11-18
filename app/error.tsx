"use client";
import { Button } from "@/components/ui/button";
import { T } from "@/components/ui/T";
import { StudyEmpty } from "@/components/ui/StudyEmpty";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <StudyEmpty mascot>
      <h1><T>This page could not be opened</T></h1>
      <p><T>This study content could not be opened right now. Try reloading the page.</T></p>
      <Button onClick={reset}><T>Try again</T></Button>
    </StudyEmpty>
  );
}
