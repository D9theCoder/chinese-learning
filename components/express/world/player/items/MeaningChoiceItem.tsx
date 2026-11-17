"use client";

import { PinyinText } from "@/components/ui/pinyin-text";
import type { RegionItem } from "@/lib/express/world/items";
import { scoreItem } from "@/lib/express/world/scoring";
import { useT } from "@/lib/i18n/LanguageProvider";
import { ChoiceQuestion } from "./ChoiceQuestion";
import { WordSpeakButton } from "./WordSpeakButton";
import type { WorldItemProps } from "./types";

type MeaningChoiceItemType = Extract<RegionItem, { type: "meaning-choice" }>;

export function MeaningChoiceItem({
  item,
  words,
  mode,
  value,
  onChange,
  checkedResult,
  onCheck,
  onContinue,
}: WorldItemProps<MeaningChoiceItemType>) {
  const t = useT();
  const word = words[item.wordId];
  const hanzi = word?.hanzi ?? item.wordId;

  return (
    <ChoiceQuestion
      mode={mode}
      answer={item.answer}
      selectedValue={typeof value === "string" ? value : null}
      checkedResult={checkedResult}
      revealMessage={item.answer}
      onContinue={onContinue}
      onSelect={(choice) => {
        onChange(choice);
        if (mode === "instant") {
          onCheck?.(choice, scoreItem(item, choice));
        }
      }}
      options={item.options.map((opt) => ({ value: opt, label: opt }))}
      prompt={
        <div className="grid justify-items-center gap-1">
          <p className="m-0 text-(length:--type-label) text-muted-foreground">
            {t("What does this mean?")}
          </p>
          <div className="flex items-center justify-center gap-2">
            <span lang="zh-Hans" className="font-hanzi text-(length:--type-chinese-large) leading-tight">
              {hanzi}
            </span>
            {word?.hanzi ? <WordSpeakButton id={item.id} hanzi={word.hanzi} /> : null}
          </div>
          {word?.pinyin ? (
            <span className="pinyin text-(length:--type-pinyin) text-pinyin">
              <PinyinText>{word.pinyin}</PinyinText>
            </span>
          ) : null}
        </div>
      }
    />
  );
}
