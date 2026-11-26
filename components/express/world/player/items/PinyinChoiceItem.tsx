"use client";

import { useMemo } from "react";
import { PinyinText } from "@/components/ui/pinyin-text";
import type { RegionItem } from "@/lib/express/world/items";
import { generatePinyinChoices } from "@/lib/express/world/pinyin-choice";
import { scoreItem } from "@/lib/express/world/scoring";
import { useT } from "@/lib/i18n/LanguageProvider";
import { ChoiceQuestion } from "./ChoiceQuestion";
import { WordSpeakButton } from "./WordSpeakButton";
import type { WorldItemProps } from "./types";

type PinyinChoiceItemType = Extract<RegionItem, { type: "pinyin-choice" }>;

export function PinyinChoiceItem({
  item,
  words,
  mode,
  value,
  onChange,
  checkedResult,
  onCheck,
  onContinue,
}: WorldItemProps<PinyinChoiceItemType>) {
  const t = useT();
  const choices = useMemo(() => generatePinyinChoices(item, words), [item, words]);

  return (
    <ChoiceQuestion
      mode={mode}
      answer={item.answer}
      selectedValue={typeof value === "string" ? value : null}
      checkedResult={checkedResult}
      revealMessage={<PinyinText>{item.answer}</PinyinText>}
      onContinue={onContinue}
      onSelect={(choice) => {
        onChange(choice);
        if (mode === "instant") {
          onCheck?.(choice, scoreItem(item, choice));
        }
      }}
      options={choices.map((opt) => ({
        value: opt,
        label: <PinyinText>{opt}</PinyinText>,
      }))}
      prompt={
        <div className="grid justify-items-center gap-1">
          <p className="m-0 text-(length:--type-label) text-muted-foreground">
            {t("Choose the pinyin for")}
          </p>
          <div className="flex items-center justify-center gap-2">
            <span lang="zh-Hans" className="font-hanzi text-(length:--type-chinese-large) leading-tight">
              {item.hanzi}
            </span>
            <WordSpeakButton id={item.id} hanzi={item.hanzi} />
          </div>
        </div>
      }
    />
  );
}
