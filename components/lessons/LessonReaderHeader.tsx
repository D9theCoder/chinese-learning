"use client";

import { HanziCells } from "@/components/ui/hanzi-cells";
import Link from "next/link";
import type { RefObject } from "react";
import type { LessonCorpus } from "@/lib/corpus/lesson.generated";
import type { ReaderLayout } from "@/lib/storage/preferences";
import { SourceDetails } from "@/components/source/SourceDetails";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/layout/Icon";
import { Badge } from "@/components/ui/badge";
import { CheckboxField } from "@/components/ui/checkbox-field";
import { PinyinText } from "@/components/ui/pinyin-text";
import { SoundButton } from "@/components/pronunciation/Pronunciation";
import { cn } from "cn";
import { T } from "@/components/ui/T";
import { LessonViewControls } from "./LessonViewControls";

const readerHeaderClass =
  "mb-4 grid gap-3 pb-4 border-b border-border lg:grid-cols-[minmax(0,_1fr)_minmax(180px,_240px)] lg:gap-x-6 lg:items-start";

const readerToolsToolbarClass =
  "flex items-center gap-y-2 gap-x-4.5 flex-wrap my-2 mx-0 sticky top-0 bg-background py-2.5 px-0 border-b border-b-border z-[10] max-[420px]:gap-[7px]";

const statusWarningClass =
  "inline-flex bg-warning text-warning-text rounded-(--radius-control) py-0.5 px-2 text-(length:--type-micro) font-[550]";

export function LessonReaderHeader({
  lesson,
  toolsRef,
  stickyTools,
  layout,
  onLayoutChange,
  hasPinyin,
  hasMeaning,
  pinyin,
  meanings,
  onTogglePreference,
}: {
  lesson: LessonCorpus;
  toolsRef: RefObject<HTMLDivElement | null>;
  stickyTools: boolean;
  layout: ReaderLayout;
  onLayoutChange: (layout: ReaderLayout) => void;
  hasPinyin: boolean;
  hasMeaning: boolean;
  pinyin: boolean;
  meanings: boolean;
  onTogglePreference: (id: "pinyin" | "meanings", value: boolean) => void;
}) {
  return (
    <>
      <header className={cn(readerHeaderClass, "reader-header")}>
        <div className="min-w-0 grid gap-2">
          <div>
            <Button asChild variant="link" className="px-0!">
              <Link href="/lessons">
                <Icon name="back" />
                <T>Back to lessons</T>
              </Link>
            </Button>
          </div>
          <div className="grid gap-1 min-w-0 reader-title-group">
            <div className="flex items-center gap-2 min-w-0 pronunciation-heading">
              <h1 className="text-(length:--type-lesson-title) font-[450] m-0">
                <HanziCells text={lesson.title.zh} />
              </h1>
              {lesson.title.zh ? (
                <SoundButton id={`lesson-title:${lesson.id}`} hanzi={lesson.title.zh} />
              ) : null}
            </div>
            {lesson.title.pinyin ? (
              <p className="pinyin m-0">
                <PinyinText>{lesson.title.pinyin}</PinyinText>
              </p>
            ) : null}
            {lesson.title.en ? (
              <p className="m-0 text-(length:--type-body) text-foreground">{lesson.title.en}</p>
            ) : null}
          </div>
        </div>
        <div className="grid gap-1.5 lg:pt-1 min-w-0 reader-meta">
          <p className="small muted m-0">
            <T params={{ number: lesson.lesson_number }}>{"Lesson {number}"}</T>
            {lesson.extraction.status !== "completed" ? (
              <>
                {" "}
                <Badge variant="secondary" className={cn(statusWarningClass, "status")}>
                  <T params={{ status: lesson.extraction.status.replaceAll("_", " ") }}>
                    {"Extraction {status}"}
                  </T>
                </Badge>
              </>
            ) : null}
          </p>
          <SourceDetails source={lesson.source} extraction={lesson.extraction.status} id={lesson.id} />
        </div>
      </header>
      <div
        ref={toolsRef}
        className={cn(
          stickyTools ? readerToolsToolbarClass : "flex items-center gap-y-2 gap-x-4.5 flex-wrap my-2 mx-0 py-2 border-b border-b-border",
          "reader-tools toolbar",
        )}
      >
        <LessonViewControls layout={layout} onChange={onLayoutChange} />
        {hasPinyin ? (
          <CheckboxField
            checked={pinyin}
            onCheckedChange={(checked) => onTogglePreference("pinyin", checked === true)}
          >
            <T>Pinyin</T>
          </CheckboxField>
        ) : null}
        {hasMeaning ? (
          <CheckboxField
            checked={meanings}
            onCheckedChange={(checked) => onTogglePreference("meanings", checked === true)}
          >
            <T>Meanings</T>
          </CheckboxField>
        ) : null}
      </div>
    </>
  );
}
