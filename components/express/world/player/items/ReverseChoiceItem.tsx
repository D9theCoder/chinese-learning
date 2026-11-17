"use client";

import type { RegionItem } from "@/lib/express/world/items";
import { scoreItem } from "@/lib/express/world/scoring";
import { useT } from "@/lib/i18n/LanguageProvider";
import { ChoiceQuestion } from "./ChoiceQuestion";
import type { WorldItemProps } from "./types";

type ReverseChoiceItemType = Extract<RegionItem, { type: "reverse-choice" }>;

export function ReverseChoiceItem({
  item,
  words,
  mode,
  value,
  onChange,
  checkedResult,
  onCheck,
  onContinue,
}: WorldItemProps<ReverseChoiceItemType>) {
  const t = useT();
  const word = words[item.wordId];
  const promptMeaning = word?.meaning ?? item.wordId;

  return (
    <ChoiceQuestion
      mode={mode}
      answer={item.answer}
      selectedValue={typeof value === "string" ? value : null}
      checkedResult={checkedResult}
      columns={item.options.length === 4 ? 2 : 1}
      revealMessage={<span lang="zh-Hans" className="font-hanzi font-semibold">{item.answer}</span>}
      onContinue={onContinue}
      onSelect={(choice) => {
        onChange(choice);
        if (mode === "instant") {
          onCheck?.(choice, scoreItem(item, choice));
        }
      }}
      options={item.options.map((opt) => ({ value: opt, label: opt, lang: "zh-Hans" }))}
      prompt={
        <div className="grid justify-items-center gap-1">
          <p className="m-0 text-(length:--type-label) text-muted-foreground">
            {t("Pick the Chinese for")}
          </p>
          <h2 className="m-0 text-(length:--type-title) leading-snug">{promptMeaning}</h2>
        </div>
      }
    />
  );
}
