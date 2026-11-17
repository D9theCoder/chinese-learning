import { BossArt, type BossArtState } from "@/components/express/world/art/BossArt";
import { BossFx, type BossFxKind } from "@/components/express/world/art/boss-fx/BossFx";
import { BossShield } from "@/components/express/world/art/boss-shield/BossShield";
import { BossShadow } from "@/components/express/world/art/boss-shadow/BossShadow";
import { cn } from "cn";

export type BossReaction = { kind: BossFxKind; beat: number };

/**
 * The boss on its stage: an optional shield ring around it (one segment per
 * question), the boss itself (or its shadow in a duel) at three quarters of
 * the box, and the reveal's effect above. Everything here is a function of its
 * props, so the fight can show the shield's crack count and nothing else, and
 * the reveal can play back outcomes it was given only after the paper is
 * submitted. Decorative: the fight's progress and the outcome are text.
 */
export function BossStage({
  shadow = false,
  pose = "idle",
  shield,
  reaction = null,
  className,
}: {
  shadow?: boolean;
  pose?: BossArtState;
  shield?: { count: number; cracked: number; fresh: number | null; broken: boolean };
  reaction?: BossReaction | null;
  className?: string;
}) {
  const Boss = shadow ? BossShadow : BossArt;
  return (
    <div data-boss-stage="" data-shadow={shadow ? "" : undefined} className={cn("relative aspect-square", className)}>
      {shield ? <BossShield {...shield} className="absolute inset-0 size-full" /> : null}
      <Boss
        state={pose}
        className="boss-react absolute top-[12.5%] left-[12.5%] size-[75%]"
        data-react={reaction?.kind}
        data-beat={reaction ? reaction.beat % 2 : undefined}
      />
      {reaction ? <BossFx key={reaction.beat} kind={reaction.kind} className="absolute inset-0 size-full" /> : null}
    </div>
  );
}
