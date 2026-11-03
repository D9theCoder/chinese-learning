import { cva, type VariantProps } from "class-variance-authority";

/**
 * Study-state colours. Callers set `data-state="neutral|perfect|practiced"`;
 * the chain below maps it onto `--state-background` / `--state-foreground`.
 * `surface: "bare"` keeps the foreground only (no filled background).
 */
export const studyState = cva(
  "[--state-background:var(--muted)] [--state-foreground:var(--muted-foreground)] text-(color:--state-foreground) data-[state=perfect]:[--state-background:var(--success-background)] data-[state=perfect]:[--state-foreground:var(--success-text)] data-[state=practiced]:[--state-background:var(--warning-background)] data-[state=practiced]:[--state-foreground:var(--warning-text)]",
  {
    variants: {
      surface: {
        filled: "bg-(color:--state-background)",
        bare: "bg-transparent",
      },
    },
    defaultVariants: { surface: "filled" },
  },
);

export type StudyStateProps = VariantProps<typeof studyState>;
