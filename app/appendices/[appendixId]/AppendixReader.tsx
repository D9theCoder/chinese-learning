"use client";

import { cn } from "cn";
import type { AppendixRecord } from "@/lib/corpus/appendix.generated";
import { readingClasses, useReadingPreferences } from "@/lib/storage/preferences";
import { useT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";
import { Card } from "@/components/ui/card";
import { HanziCells } from "@/components/ui/hanzi-cells";
import { PinyinText } from "@/components/ui/pinyin-text";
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
        title={
          <span className="inline-flex flex-wrap items-baseline gap-x-3 gap-y-1.5">
            <HanziCells text={appendix.title.zh} />
            {appendix.title.en ? (
              <>
                <span className="sr-only"> — </span>
                <span className="text-(length:--type-title) font-normal text-muted-foreground">
                  {appendix.title.en}
                </span>
              </>
            ) : null}
          </span>
        }
        description={
          appendix.title.pinyin ? (
            <span className="pinyin">
              <PinyinText>{appendix.title.pinyin}</PinyinText>
            </span>
          ) : undefined
        }
      />
      {appendix.completeness === "partial" ? (
        <Alert variant="warning">
          <T>Partial appendix: the supplied source ends after this page. The remaining summary is not included.</T>
        </Alert>
      ) : null}
      <Card className="block gap-0 p-6 mb-6.5">
        <SourceContent value={appendix.content} context={appendix.title.zh} headingLevel={2} />
        <SourceDetails source={appendix.source} verification={appendix.verification} id={appendix.id} />
      </Card>
    </article>
  );
}
