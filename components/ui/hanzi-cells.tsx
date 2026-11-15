import type { ComponentProps } from "react";
import { cn } from "cn";

/** Chinese set the way a copybook prints it: one character per ruled practice
 * cell with centre guides. Assistive technology reads the unbroken text once;
 * the cells are presentation. The look lives in ui.css. */
export function HanziCells({ text, className, ...props }: { text: string } & Omit<ComponentProps<"span">, "children">) {
  const characters = Array.from(text).filter((character) => character.trim().length > 0);
  return (
    <span data-slot="hanzi-cells" lang="zh-Hans" className={cn("hanzi-cells", className)} {...props}>
      <span className="sr-only">{text}</span>
      {characters.map((character, index) => (
        <span key={index} className="hanzi-cell" aria-hidden="true">
          {character}
        </span>
      ))}
    </span>
  );
}
