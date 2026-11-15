"use client";

import { useState } from "react";
import { T } from "@/components/ui/T";
import { SpeakingStep } from "@/components/speech/SpeakingStep";

/** Optional speaking practice for one word or dialogue line. The speaking
 * step, and with it any microphone prompt, mounts only once the learner opens
 * it; the result is practice feedback and is never saved as a score. */
export function SayIt({ hanzi, pinyin, meaning }: { hanzi: string; pinyin?: string | null; meaning?: string | null }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="sentence-writing" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>
        <T>Say it</T>
      </summary>
      {open ? <SpeakingStep targetHanzi={hanzi} targetPinyin={pinyin} meaning={meaning} showPrompt={false} /> : null}
    </details>
  );
}
