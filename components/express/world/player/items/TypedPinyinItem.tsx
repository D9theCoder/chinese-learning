"use client";

import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PinyinText } from "@/components/ui/pinyin-text";
import { ResultBand } from "@/components/ui/result-band";
import type { RegionItem } from "@/lib/express/world/items";
import { scoreItem } from "@/lib/express/world/scoring";
import { useT } from "@/lib/i18n/LanguageProvider";
import { WordSpeakButton } from "./WordSpeakButton";
import type { WorldItemProps } from "./types";

type TypedPinyinItemType = Extract<RegionItem, { type: "typed-pinyin" }>;

export function TypedPinyinItem({
  item,
  mode,
  value,
  onChange,
  checkedResult,
  onCheck,
  onContinue,
}: WorldItemProps<TypedPinyinItemType>) {
  const t = useT();
  const deferred = mode === "deferred";
  const textValue = typeof value === "string" ? value : "";
  const answered = !deferred && Boolean(checkedResult);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (deferred || answered || !textValue.trim()) return;
    onCheck?.(textValue, scoreItem(item, textValue));
  }

  return (
    <form className="grid gap-3" data-slot="world-typed-pinyin" onSubmit={handleSubmit}>
      <div className="grid justify-items-center gap-1.5 text-center">
        <p className="m-0 text-(length:--type-label) text-muted-foreground">
          {t("Type the pinyin for")}
        </p>
        <div className="flex items-center justify-center gap-2">
          <span lang="zh-Hans" className="font-hanzi text-(length:--type-chinese-large) leading-tight">
            {item.hanzi}
          </span>
          <WordSpeakButton id={item.id} hanzi={item.hanzi} />
        </div>
      </div>
      <div className="grid gap-1.5">
        <Input
          aria-label={t("Pinyin answer")}
          value={textValue}
          readOnly={answered}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder={t("e.g. ni3 hao3 or nǐ hǎo")}
          onChange={(event) => {
            if (!answered) onChange(event.target.value);
          }}
        />
        <p className="m-0 text-(length:--type-micro) text-muted-foreground text-center">
          {t("Tone marks or tone numbers both count.")}
        </p>
      </div>
      {answered && checkedResult ? (
        <ResultBand
          outcome={checkedResult.correct ? "correct" : "incorrect"}
          message={<PinyinText>{item.answer}</PinyinText>}
          action={
            onContinue ? (
              <Button onClick={onContinue} autoFocus>
                {t("Continue")}
              </Button>
            ) : null
          }
        />
      ) : null}
    </form>
  );
}
