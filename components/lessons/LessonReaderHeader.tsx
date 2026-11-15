"use client";

import { HanziCells } from "@/components/ui/hanzi-cells";
import Link from "next/link";
import type { RefObject } from "react";
import type { LessonCorpus } from "@/lib/corpus/lesson.generated";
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
  "max-md:gap-y-0.5 max-md:gap-x-3 lg:grid lg:[grid-template-columns:minmax(0,_1fr)_minmax(160px,_240px)] lg:gap-y-2 lg:gap-x-6 lg:items-start";

const readerToolsToolbarClass =
  "flex items-center gap-y-2 gap-x-4.5 flex-wrap my-2 mx-0 sticky top-0 bg-background py-2 px-0 border-b border-b-border z-[10] max-[420px]:gap-[7px]";

const statusStatusWarningClass =
  "inline-flex bg-warning text-warning-text rounded-(--radius-control) py-0.5 px-2 text-(length:--type-micro) font-[550]";

export function LessonReaderHeader({
  lesson,
  toolsRef,
  stickyTools,
  mode,
  onModeChange,
  hasPinyin,
  hasMeaning,
  pinyin,
  meanings,
  onTogglePreference,
}: {
  lesson: LessonCorpus;
  toolsRef: RefObject<HTMLDivElement | null>;
  stickyTools: boolean;
  mode: "learning" | "source";
  onModeChange: (mode: "learning" | "source") => void;
  hasPinyin: boolean;
  hasMeaning: boolean;
  pinyin: boolean;
  meanings: boolean;
  onTogglePreference: (id: "pinyin" | "meanings", value: boolean) => void;
}) {
  return (
    <>
      <header className={cn(readerHeaderClass, "reader-header")}>
        <Button asChild variant="link">
          <Link href="/lessons">
            <Icon name="back" />
            <T>Back to lessons</T>
          </Link>
        </Button>
        <div className="lg:grid lg:gap-1 lg:min-w-0 reader-title-group">
          <div className="flex items-center gap-2 min-w-0 pronunciation-heading">
            <h1 className="text-(length:--type-lesson-title) font-[450]">
              <HanziCells text={lesson.title.zh} />
            </h1>
            {lesson.title.zh && <SoundButton id={`lesson-title:${lesson.id}`} hanzi={lesson.title.zh} />}
          </div>
          {lesson.title.pinyin ? (
            <p className="pinyin">
              <PinyinText>{lesson.title.pinyin}</PinyinText>
            </p>
          ) : null}
          <p>{lesson.title.en}</p>
        </div>
        <div className="lg:grid lg:gap-1 lg:pt-1 lg:min-w-0 reader-meta">
          <p className="small muted">
            <T>Lesson</T> {lesson.lesson_number}{" "}
            {lesson.extraction.status !== "completed" ? (
              <Badge variant="secondary" className={cn(statusStatusWarningClass, "status")}>
                <T>Extraction</T> {lesson.extraction.status.replaceAll("_", " ")}
              </Badge>
            ) : null}
          </p>
          <SourceDetails source={lesson.source} extraction={lesson.extraction.status} id={lesson.id} />
        </div>
      </header>
      <div
        ref={toolsRef}
        className={stickyTools ? cn(readerToolsToolbarClass, "reader-tools toolbar") : undefined}
      >
        <LessonViewControls mode={mode} onChange={onModeChange} />
        {mode === "learning" && hasPinyin ? (
          <CheckboxField
            checked={pinyin}
            onCheckedChange={(checked) => onTogglePreference("pinyin", checked === true)}
          >
            <T>Pinyin</T>
          </CheckboxField>
        ) : null}
        {mode === "learning" && hasMeaning ? (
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
