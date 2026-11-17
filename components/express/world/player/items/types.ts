"use client";

import type { RegionItem } from "@/lib/express/world/items";
import type { ItemResponse, ItemResult } from "@/lib/express/world/scoring";
import type { WorldSoundEffect } from "@/lib/express/world/sound";
import type { RegionWord } from "@/lib/express/world/types";

export type WorldItemMode = "instant" | "deferred";

export type WorldItemProps<TItem extends RegionItem = RegionItem> = {
  item: TItem;
  words: Readonly<Record<string, RegionWord>>;
  mode: WorldItemMode;
  value: ItemResponse | undefined;
  onChange: (response: ItemResponse) => void;
  /** Instant mode only: settled result once checked. */
  checkedResult?: ItemResult | null;
  /** Instant mode only: reports a checked item response and its result. */
  onCheck?: (response: ItemResponse, result: ItemResult) => void;
  /** Instant mode only: advances from ResultBand to the next step. */
  onContinue?: () => void;
  /** Instant mode / neutral audio cues. */
  onSound?: (effect: WorldSoundEffect) => void;
  /** Deferred mode: allows skipping handwriting when stroke data fails offline. */
  onOfflineSkip?: () => void;
};
