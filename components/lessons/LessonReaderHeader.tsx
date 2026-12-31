"use client";

import Link from "next/link";
import type { LessonCorpus } from "@/lib/corpus/lesson.generated";
import type { ReaderLayout } from "@/lib/storage/preferences";
import { SourceDetails } from "@/components/source/SourceDetails";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/layout/Icon";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { StatusMark } from "@/components/ui/status-mark";
import { SwitchField } from "@/components/ui/switch";
import { PinyinText } from "@/components/ui/pinyin-text";
import { SoundButton } from "@/components/pronunciation/Pronunciation";
import { useT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";
import { LessonCover } from "./LessonCover";
import { LessonViewControls } from "./LessonViewControls";
import { lessonLabel } from "@/lib/lessons/books";

/** Set-once reading preferences (layout, pinyin, meanings) behind one View
 * button: they also live in Settings and need no permanent toolbar. */
function ReaderViewMenu({
  layout,
  onLayoutChange,
  hasPinyin,
  hasMeaning,
  pinyin,
  meanings,
  onTogglePreference,
}: {
  layout: ReaderLayout;
  onLayoutChange: (layout: ReaderLayout) => void;
  hasPinyin: boolean;
  hasMeaning: boolean;
  pinyin: boolean;
  meanings: boolean;
  onTogglePreference: (id: "pinyin" | "meanings", value: boolean) => void;
}) {
  const t = useT();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" data-slot="button" variant="secondary" className="reader-view-trigger flex-none max-[479px]:w-11 max-[479px]:px-0">
          <Icon name="filters" size={18} />
          <span className="max-[479px]:sr-only">
            <T>View</T>
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="reader-view-menu" aria-label={t("Reading view")}>
        <LessonViewControls layout={layout} onChange={onLayoutChange} />
        {hasPinyin || hasMeaning ? (
          <div className="grid">
            {hasPinyin ? (
              <SwitchField checked={pinyin} onCheckedChange={(checked) => onTogglePreference("pinyin", checked)}>
                <T>Pinyin</T>
              </SwitchField>
            ) : null}
            {hasMeaning ? (
              <SwitchField checked={meanings} onCheckedChange={(checked) => onTogglePreference("meanings", checked)}>
                <T>Meanings</T>
              </SwitchField>
            ) : null}
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}

/** One header row: back, the lesson's object, its title with its sound, pinyin
 * and English, and the View menu. The lesson number and partial-extraction
 * mark sit in one small line under the title. */
export function LessonReaderHeader({
  lesson,
  layout,
  onLayoutChange,
  hasPinyin,
  hasMeaning,
  pinyin,
  meanings,
  onTogglePreference,
  pastStart,
}: {
  lesson: LessonCorpus;
  /** Past the first slide a phone keeps only the title, so the text starts higher. */
  pastStart: boolean;
  layout: ReaderLayout;
  onLayoutChange: (layout: ReaderLayout) => void;
  hasPinyin: boolean;
  hasMeaning: boolean;
  pinyin: boolean;
  meanings: boolean;
  onTogglePreference: (id: "pinyin" | "meanings", value: boolean) => void;
}) {
  const t = useT();
  return (
    <header className="reader-header mb-4 grid gap-2" data-past-start={pastStart ? "" : undefined}>
      <div className="flex items-start gap-2 min-w-0">
        <Button asChild variant="ghost" size="icon" className="flex-none -ml-2.5">
          <Link href="/lessons" aria-label={t("Back to lessons")} data-icon-host="">
            <Icon name="back" />
          </Link>
        </Button>
        <LessonCover lessonId={lesson.id} className="reader-cover" />
        <div className="min-w-0 flex-1 grid gap-0.5 reader-title-group">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0 pronunciation-heading">
            <h1 className="text-(length:--type-lesson-title) font-normal m-0" lang="zh-Hans">
              {lesson.title.zh}
            </h1>
            {lesson.title.zh ? <SoundButton id={`lesson-title:${lesson.id}`} hanzi={lesson.title.zh} /> : null}
            {lesson.title.pinyin || lesson.title.en ? (
              <p className="reader-title-more m-0 min-w-0 basis-full min-[760px]:basis-auto text-(length:--type-label)">
                {lesson.title.pinyin ? (
                  <span className="pinyin mr-2">
                    <PinyinText>{lesson.title.pinyin}</PinyinText>
                  </span>
                ) : null}
                {lesson.title.en ? <span className="text-foreground">{lesson.title.en}</span> : null}
              </p>
            ) : null}
          </div>
          <p className="reader-title-more small muted m-0 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>{lessonLabel(t, lesson.id)}</span>
            {lesson.extraction.status !== "completed" ? (
              <StatusMark state="partial">
                <T>Partial content</T>
              </StatusMark>
            ) : null}
          </p>
        </div>
        <ReaderViewMenu
          layout={layout}
          onLayoutChange={onLayoutChange}
          hasPinyin={hasPinyin}
          hasMeaning={hasMeaning}
          pinyin={pinyin}
          meanings={meanings}
          onTogglePreference={onTogglePreference}
        />
      </div>
      <SourceDetails source={lesson.source} extraction={lesson.extraction.status} id={lesson.id} />
    </header>
  );
}
