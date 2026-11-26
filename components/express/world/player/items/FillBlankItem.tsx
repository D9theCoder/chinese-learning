"use client";

import type { RegionItem } from "@/lib/express/world/items";
import { scoreItem } from "@/lib/express/world/scoring";
import { useT } from "@/lib/i18n/LanguageProvider";
import { ChoiceQuestion } from "./ChoiceQuestion";
import type { WorldItemProps } from "./types";

type FillBlankItemType = Extract<RegionItem, { type: "fill-blank" }>;

export function FillBlankItem({
  item,
  mode,
  value,
  onChange,
  checkedResult,
  onCheck,
  onContinue,
}: WorldItemProps<FillBlankItemType>) {
  const t = useT();
  const chosen = typeof value === "string" ? value : null;
  const parts = item.sentence.split("＿");
  const before = parts[0] ?? "";
  const after = parts.slice(1).join("＿");

  return (
    <ChoiceQuestion
      mode={mode}
      answer={item.answer}
      selectedValue={chosen}
      checkedResult={checkedResult}
      columns={item.options.length === 4 ? 2 : 1}
      revealMessage={
        <span lang="zh-Hans" className="font-hanzi font-semibold">
          {before}
          {item.answer}
          {after}
        </span>
      }
      onContinue={onContinue}
      onSelect={(choice) => {
        onChange(choice);
        if (mode === "instant") {
          onCheck?.(choice, scoreItem(item, choice));
        }
      }}
      options={item.options.map((opt) => ({ value: opt, label: opt, lang: "zh-Hans" }))}
      prompt={
        <div className="grid justify-items-center gap-1.5">
          <p className="m-0 text-(length:--type-label) text-muted-foreground">
            {t("Fill in the blank")}
          </p>
          <p lang="zh-Hans" className="m-0 font-hanzi text-(length:--type-chinese) leading-relaxed">
            {before}
            <span
              className="mx-1 inline-block min-w-10 border-b-2 border-primary px-1.5 text-center font-semibold"
            >
              {chosen ?? "\u00A0"}
            </span>
            {after}
          </p>
          <p className="meaning m-0 text-(length:--type-label) text-muted-foreground">
            {item.english}
          </p>
        </div>
      }
    />
  );
}
