"use client";

import type { ReactNode } from "react";
import { SoundButton } from "@/components/pronunciation/Pronunciation";

/**
 * A printed exercise's heading: its number in a small practice cell, the
 * printed prompt as the heading with its sound, and the English instruction
 * as one line of body text. No field names are printed.
 */
export function ExerciseHeading({
  id,
  number,
  promptZh,
  promptEn,
  fallbackTitle,
  action,
  headingLevel = 3,
}: {
  /** English heading when the source prints no prompt. */
  fallbackTitle?: string;
  id: string;
  number?: string | number;
  promptZh?: string;
  promptEn?: string;
  action?: ReactNode;
  headingLevel?: 3 | 4;
}) {
  const Heading = headingLevel === 3 ? "h3" : "h4";
  return (
    <div className="exercise-heading mb-2 grid gap-1">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {number !== undefined ? (
          <span className="exercise-number hanzi-cells" aria-hidden="true">
            <span className="hanzi-cell">{String(number)}</span>
          </span>
        ) : null}
        {promptZh ? (
          <Heading className="m-0! zh exercise-prompt" lang="zh-Hans">
            {number !== undefined ? <span className="sr-only">{`${number}. `}</span> : null}
            {promptZh}
          </Heading>
        ) : null}
        {!promptZh && fallbackTitle ? <Heading className="m-0! exercise-prompt">{fallbackTitle}</Heading> : null}
        {promptZh ? <SoundButton id={`exercise-prompt:${id}`} hanzi={promptZh} /> : null}
        {action ? <span className="ml-auto">{action}</span> : null}
      </div>
      {promptEn ? <p className="m-0 source-prose">{promptEn}</p> : null}
    </div>
  );
}
