"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/layout/Icon";
import { SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { StudySheet } from "@/components/ui/study-sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { T } from "@/components/ui/T";
import type { ReviewCard } from "@/lib/storage/db.client";
import { useT } from "@/lib/i18n/LanguageProvider";
import { AddWords } from "./AddWords";

const CardBrowser = dynamic(() => import("./CardBrowser"));
const FlaggedMaterial = dynamic(() => import("@/components/express/material/FlaggedMaterial"));

export type DeckTab = "cards" | "add" | "flagged";

/** Review's housekeeping in one sheet: the enrolled cards, adding a chapter
 * by hand, and everything flagged for later. The page itself keeps only the
 * card being reviewed. */
export function DeckSheet({
  open,
  tab,
  cards,
  onOpenChange,
  onTabChange,
  onChange,
}: {
  open: boolean;
  tab: DeckTab;
  cards: ReviewCard[];
  onOpenChange: (open: boolean) => void;
  onTabChange: (tab: DeckTab) => void;
  /** Cards were added or taken back; due counts need a fresh clock. */
  onChange: () => void;
}) {
  const t = useT();
  return (
    <StudySheet open={open} onOpenChange={onOpenChange} onEscapeKeyDown={() => onOpenChange(false)}>
      <SheetContent side="bottom" className="deck-sheet" showCloseButton={false}>
        <div className="deck-sheet-head">
          <SheetTitle className="deck-sheet-title">
            <T>Deck</T>
          </SheetTitle>
          <SheetDescription className="sr-only">
            <T>Your review cards, adding a chapter, and flagged material.</T>
          </SheetDescription>
          <SheetClose asChild>
            <Button variant="ghost" size="icon" className="deck-sheet-close" aria-label={t("Close deck")}>
              <Icon name="close" />
            </Button>
          </SheetClose>
        </div>
        <Tabs value={tab} onValueChange={(value) => onTabChange(value as DeckTab)}>
          <TabsList aria-label={t("Deck")}>
            <TabsTrigger value="cards">
              <T params={{ count: cards.length }}>{"Cards · {count}"}</T>
            </TabsTrigger>
            <TabsTrigger value="add">
              <T>Add</T>
            </TabsTrigger>
            <TabsTrigger value="flagged">
              <T>Flagged</T>
            </TabsTrigger>
          </TabsList>
          <TabsContent value="cards" className="deck-sheet-panel">
            <CardBrowser cards={cards} />
          </TabsContent>
          <TabsContent value="add" className="deck-sheet-panel">
            <p className="deck-sheet-note">
              <T>Review can add words from your study automatically, so adding a chapter is optional.</T>{" "}
              <Button asChild variant="link" className="deck-sheet-link">
                <Link href="/settings?section=study">
                  <T>Change automatic adding</T>
                </Link>
              </Button>
            </p>
            <AddWords cards={cards} onChange={onChange} />
          </TabsContent>
          <TabsContent value="flagged" className="deck-sheet-panel">
            <FlaggedMaterial embedded />
          </TabsContent>
        </Tabs>
      </SheetContent>
    </StudySheet>
  );
}
