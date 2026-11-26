"use client";

import type { WorldItemProps } from "./types";
import { FillBlankItem } from "./FillBlankItem";
import { HandwritingItem } from "./HandwritingItem";
import { ListenChooseItem } from "./ListenChooseItem";
import { MatchPairsItem } from "./MatchPairsItem";
import { MeaningChoiceItem } from "./MeaningChoiceItem";
import { PinyinChoiceItem } from "./PinyinChoiceItem";
import { ReverseChoiceItem } from "./ReverseChoiceItem";
import { ScrambleItem } from "./ScrambleItem";
import { ToneListenItem } from "./ToneListenItem";
import { TypedPinyinItem } from "./TypedPinyinItem";

export function WorldItemRenderer(props: WorldItemProps) {
  const { item } = props;
  switch (item.type) {
    case "listen-choose":
      return <ListenChooseItem {...props} item={item} />;
    case "tone-listen":
      return <ToneListenItem {...props} item={item} />;
    case "meaning-choice":
      return <MeaningChoiceItem {...props} item={item} />;
    case "reverse-choice":
      return <ReverseChoiceItem {...props} item={item} />;
    case "match-pairs":
      return <MatchPairsItem {...props} item={item} />;
    case "scramble":
      return <ScrambleItem {...props} item={item} />;
    case "fill-blank":
      return <FillBlankItem {...props} item={item} />;
    case "pinyin-choice":
      return <PinyinChoiceItem {...props} item={item} />;
    case "typed-pinyin":
      return <TypedPinyinItem {...props} item={item} />;
    case "handwriting":
      return <HandwritingItem {...props} item={item} />;
  }
}
