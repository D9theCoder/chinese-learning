"use client";

import { cn } from "cn";
import type { AppendixRecord } from "@/lib/corpus/appendix.generated";
import { readingClasses, useReadingPreferences } from "@/lib/storage/preferences";
import { useT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";
import { Card } from "@/components/ui/card";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { PageHeading } from "@/components/navigation/PageHeading";
import { SourceContent } from "@/components/source/SourceContent";
import { SourceDetails } from "@/components/source/SourceDetails";

export function AppendixReader({ appendix }: { appendix: AppendixRecord }) {
  const t = useT();
  const preferences = useReadingPreferences();
  return (
    <article className={cn("max-w-225 reader", readingClasses(preferences))}>
      <PageHeading
        back={{ href: "/lessons", label: t("Back to lessons") }}
        title={appendix.title.zh}
        description={appendix.title.en}
      />
      <Alert variant={appendix.completeness === "partial" ? "warning" : "info"}>
        {appendix.completeness === "partial" ? (
          <T>Partial appendix: the supplied source ends after this page. The remaining summary is not included.</T>
        ) : (
          <T>Complete appendix as recorded in the source.</T>
        )}
      </Alert>
      <Card className="block gap-0 p-6 mb-6.5">
        <SourceContent value={appendix.content} context={appendix.title.zh} headingLevel={2} />
        <SourceDetails source={appendix.source} verification={appendix.verification} id={appendix.id} />
      </Card>
    </article>
  );
}
