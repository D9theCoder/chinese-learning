"use client";

import { ListeningItem } from "@/components/exercises/ListeningItem";
import { PinyinText } from "@/components/ui/pinyin-text";
import type { RegionItem } from "@/lib/express/world/items";
import { scoreItem } from "@/lib/express/world/scoring";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { WorldItemProps } from "./types";

type ListenChooseItemType = Extract<RegionItem, { type: "listen-choose" }>;

export function ListenChooseItem({
  item,
  mode,
  value,
  onChange,
  onCheck,
  onContinue,
}: WorldItemProps<ListenChooseItemType>) {
  const t = useT();
  const options = item.options.map((opt) => ({
    id: opt,
    label: item.mode === "pinyin" ? <PinyinText>{opt}</PinyinText> : opt,
    lang: item.mode === "hanzi" ? ("zh-Hans" as const) : undefined,
  }));

  return (
    <ListeningItem
      id={item.id}
      audio={{ kind: "voice", hanzi: item.hanzi }}
      prompt={t("Which word do you hear?")}
      options={options}
      answerId={item.answer}
      mode={mode}
      compact
      value={typeof value === "string" ? value : null}
      reveal={
        <span>
          <span lang="zh-Hans" className="font-hanzi font-semibold">{item.hanzi}</span>
          {item.mode === "pinyin" ? (
            <>
              {" · "}
              <PinyinText>{item.answer}</PinyinText>
            </>
          ) : null}
        </span>
      }
      onSelect={(chosenId) => {
        onChange(chosenId);
      }}
      onResult={(res) => {
        if (mode === "instant") {
          onCheck?.(res.chosenId, scoreItem(item, res.chosenId));
        }
      }}
      onContinue={onContinue}
    />
  );
}
