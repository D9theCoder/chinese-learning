"use client";

import { useMemo } from "react";
import { useAppPreferences } from "@/lib/storage/preferences";
import Link from "next/link";
import { ChevronRightIcon } from "@/components/icons";
import { Bubble } from "@/components/ui/bubble";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PinyinText } from "@/components/ui/pinyin-text";
import { T } from "@/components/ui/T";
import { useT } from "@/lib/i18n/LanguageProvider";
import { collectStepStudyAids, getDailyFunFact, type StepStudyAid } from "@/lib/express/study-aids";

function triggerText(aid: StepStudyAid, t: ReturnType<typeof useT>): string {
  switch (aid.kind) {
    case "tone":
      return t("Tone note");
    case "grammar":
      return t("Grammar point");
    case "tip":
      return t("Study tip");
  }
}

/**
 * Margin study-aid popovers (tone change rules, curated tips, grammar links)
 * rendered through the shared tap-triggered Bubble primitive with visible
 * "Study tip" attribution.
 */
export function StudyAidBubbles({
  hanzi,
  pinyin,
  itemId,
  grammarId,
  bookId = "dc2-ec1",
}: {
  hanzi?: string;
  pinyin?: string | null;
  itemId?: string;
  grammarId?: string;
  bookId?: string;
}) {
  const t = useT();
  const aids = useMemo(
    () => collectStepStudyAids({ hanzi, pinyin, itemId, grammarId, bookId }),
    [hanzi, pinyin, itemId, grammarId, bookId],
  );
  if (!aids.length) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 mt-2" aria-label={t("Study tips and notes")}>
      {aids.map((aid) => (
        <Bubble
          key={`${aid.kind}:${aid.id}:${aid.kind === "tone" ? aid.trigger : ""}`}
          attribution={t("Study tip")}
          label={`${triggerText(aid, t)}: ${aid.title}`}
          triggerLabel={triggerText(aid, t)}
        >
          <p className="m-0 mb-1.5 font-semibold text-primary">{aid.title}</p>
          <p className="m-0">{aid.body}</p>
          {aid.kind === "tone" && aid.example ? (
            <p className="m-0 mt-2 text-(length:--type-label) text-muted-foreground">
              <PinyinText>{aid.example}</PinyinText>
            </p>
          ) : null}
          {aid.kind === "grammar" ? (
            <div className="mt-2">
              <Button asChild variant="link" size="sm">
                <Link href={aid.href}>
                  <T>Open grammar point</T>
                  <ChevronRightIcon size={16} aria-hidden="true" />
                </Link>
              </Button>
            </div>
          ) : null}
        </Bubble>
      ))}
    </div>
  );
}

/** Date-stable fun fact popover for the Express Learn hub. */
export function DailyFunFactBubble() {
  const t = useT();
  const preferences = useAppPreferences();
  const fact = useMemo(() => getDailyFunFact(), []);
  // Settings > Fun fact of the day can turn it off.
  if (!fact || preferences?.funFact === false) return null;

  return (
    <Bubble
      attribution={t("Study tip")}
      label={t("Fun fact of the day: {title}", { title: fact.title })}
      triggerLabel={t("Fun fact of the day")}
    >
      <p className="m-0 mb-1.5 font-semibold text-primary">{fact.title}</p>
      {fact.hanzi ? (
        <p className="m-0 mb-1.5 zh" lang="zh-Hans">
          {fact.hanzi}{" "}
          {fact.pinyin ? (
            <span className="pinyin">
              <PinyinText>{fact.pinyin}</PinyinText>
            </span>
          ) : null}
        </p>
      ) : null}
      <p className="m-0">{fact.body}</p>
    </Bubble>
  );
}

/** End-of-session fun fact card shown inside the session recap. */
export function DailyFunFactCard() {
  const t = useT();
  const fact = useMemo(() => getDailyFunFact(), []);
  if (!fact) return null;

  return (
    <Card className="p-4 gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="bubble-attribution">{t("Study tip")}</span>
        <span className="small muted">{t("Fun fact of the day")}</span>
      </div>
      <p className="m-0 font-semibold text-primary">{fact.title}</p>
      {fact.hanzi ? (
        <p className="m-0 text-(length:--type-label)">
          <span className="zh" lang="zh-Hans">{fact.hanzi}</span>{" "}
          {fact.pinyin ? (
            <span className="pinyin">
              <PinyinText>{fact.pinyin}</PinyinText>
            </span>
          ) : null}
        </p>
      ) : null}
      <p className="m-0 text-(length:--type-label)">{fact.body}</p>
    </Card>
  );
}
