"use client";
import type { ReviewCard } from "@/lib/storage/db.client";
import type { MemoryStage } from "@/lib/review/insights";
import { SoundButton } from "@/components/pronunciation/Pronunciation";
import { PinyinText } from "@/components/ui/pinyin-text";
import { cn } from "cn";
import { T } from "@/components/ui/T";
import { useT } from "@/lib/i18n/LanguageProvider";

const stages: { stage: MemoryStage; label: string; note: string; className: string }[] = [
  { stage: "new", label: "New", note: "not yet reviewed", className: "bg-muted-foreground/35" },
  { stage: "learning", label: "Learning", note: "short steps", className: "bg-warning-text/70" },
  { stage: "young", label: "Growing", note: "under three weeks", className: "bg-selected-border" },
  { stage: "mature", label: "Held", note: "three weeks or more", className: "bg-success-text" },
];

/** How the deck is settling into memory, and which words keep slipping away. */
export function MemoryOverview({
  counts,
  slipping,
}: {
  counts: Record<MemoryStage, number>;
  slipping: ReviewCard[];
}) {
  const t = useT();
  const total = stages.reduce((sum, item) => sum + counts[item.stage], 0);
  if (!total) return null;
  return (
    <section aria-labelledby="memory-title" className="mt-9">
      <h2 id="memory-title"><T>Your memory</T></h2>
      <div
        className="mt-3 flex h-3.5 overflow-hidden rounded-(--radius-control) bg-muted"
        role="img"
        aria-label={stages.map((item) => `${counts[item.stage]} ${t(item.label).toLowerCase()}`).join(", ")}
      >
        {stages.map((item) =>
          counts[item.stage] ? (
            <span
              key={item.stage}
              className={cn("block h-full border-r-2 border-r-surface last:border-r-0", item.className)}
              style={{ flexGrow: counts[item.stage], flexBasis: 0 }}
            />
          ) : null,
        )}
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 md:grid-cols-4">
        {stages.map((item) => (
          <div key={item.stage} className="grid grid-cols-[10px_1fr] items-baseline gap-x-2">
            <span aria-hidden="true" className={cn("size-2.5 translate-y-[-1px] rounded-full", item.className)} />
            <dt className="text-(length:--type-label) font-semibold"><T>{item.label}</T></dt>
            <dd className="col-start-2 m-0 text-(length:--type-label) text-muted-foreground">
              <span className="font-semibold tabular-nums text-foreground">{counts[item.stage]}</span> · {item.note}
            </dd>
          </div>
        ))}
      </dl>
      {slipping.length ? (
        <>
          <h3 className="mt-7 mb-1"><T>Words that keep slipping</T></h3>
          <p className="mt-0 mb-2 text-(length:--type-label) text-muted-foreground">
            <T>Forgotten after you had learned them. They return sooner on their own, and a minute of writing helps them stick.</T>
          </p>
          <ul className="m-0 list-none p-0">
            {slipping.map((card) => {
              const [pinyin, ...meaning] = card.back.split("\n");
              return (
                <li
                  key={card.id}
                  className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-x-3.5 border-b border-border py-2.5 last:border-b-0"
                >
                  <span className="zh m-0" lang="zh-Hans">
                    {card.front}
                  </span>
                  <span className="min-w-0">
                    {card.kind === "recognition" && pinyin ? (
                      <span className="pinyin block">
                        <PinyinText>{pinyin}</PinyinText>
                      </span>
                    ) : null}
                    <span className="block truncate text-(length:--type-label) text-muted-foreground">
                      {card.kind === "writing" ? t("Writing") : meaning.join(" ") || t("Meaning not supplied")}
                    </span>
                  </span>
                  <span className="text-(length:--type-label) font-semibold whitespace-nowrap text-error-text tabular-nums">
                    <T params={{ count: card.card.lapses }}>{"Forgot ×{count}"}</T>
                  </span>
                  <SoundButton id={`slipping:${card.id}`} hanzi={card.front} />
                </li>
              );
            })}
          </ul>
        </>
      ) : null}
    </section>
  );
}
