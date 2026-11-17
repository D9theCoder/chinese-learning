import type { Item, Step, ExpressRegion } from "./region.generated";

export type RegionItem = Item;
export type RegionStep = Step;
export type RegionContent = ExpressRegion;
export type RegionItemType = Item["type"];

/** Items that play audio; a boss paper needs at least two. */
export const isListeningItem = (item: Item) => item.type === "listen-choose" || item.type === "tone-listen";
