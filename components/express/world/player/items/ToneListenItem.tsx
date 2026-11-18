"use client";

import { ListeningItem } from "@/components/exercises/ListeningItem";
import type { RegionItem } from "@/lib/express/world/items";
import { scoreItem } from "@/lib/express/world/scoring";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { WorldItemProps } from "./types";

type ToneListenItemType = Extract<RegionItem, { type: "tone-listen" }>;

const TONE_OPTIONS = [
  { tone: 1, key: "Tone 1 (ˉ)" },
  { tone: 2, key: "Tone 2 (ˊ)" },
  { tone: 3, key: "Tone 3 (ˇ)" },
  { tone: 4, key: "Tone 4 (ˋ)" },
  { tone: 5, key: "Neutral tone" },
] as const;

export function ToneListenItem({
  item,
  mode,
  value,
  onChange,
  onCheck,
  onContinue,
}: WorldItemProps<ToneListenItemType>) {
  const t = useT();
  const options = TONE_OPTIONS.map((entry) => ({
    id: String(entry.tone),
    label: t(entry.key),
  }));
  const answerMeta = TONE_OPTIONS.find((entry) => entry.tone === item.answerTone);

  return (
    <ListeningItem
      id={item.id}
      audio={{ kind: "voice", hanzi: item.hanzi }}
      prompt={t("Which tone do you hear?")}
      options={options}
      answerId={String(item.answerTone)}
      mode={mode}
      compact
      value={typeof value === "number" ? String(value) : null}
      reveal={
        <span>
          <span lang="zh-Hans" className="font-hanzi font-semibold">{item.hanzi}</span>
          {" · "}
          {answerMeta ? t(answerMeta.key) : String(item.answerTone)}
        </span>
      }
      onSelect={(chosenId) => {
        onChange(Number(chosenId));
      }}
      onResult={(res) => {
        if (mode === "instant") {
          const tone = Number(res.chosenId);
          onCheck?.(tone, scoreItem(item, tone));
        }
      }}
      onContinue={onContinue}
    />
  );
}
