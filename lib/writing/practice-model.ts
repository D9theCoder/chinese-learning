import type { WritingAttempt } from "@/lib/storage/db.client";
export class PracticeSession {
  readonly id = crypto.randomUUID();
  readonly startedAt = new Date().toISOString();
  mistakes = 0;
  completedStrokes = 0;
  hints = 0;
  closed = false;
  constructor(
    readonly character: string,
    readonly totalStrokes: number,
    readonly revision: string,
    readonly sourceItemId?: string,
    readonly mode: "guided" | "quiz" = "quiz",
  ) {}
  correct(strokeNumber: number, mistakes: number) {
    if (this.closed) return;
    this.completedStrokes = Math.max(this.completedStrokes, strokeNumber + 1);
    this.mistakes = mistakes;
  }
  mistake(count: number) {
    if (!this.closed) this.mistakes = count;
  }
  hint() {
    if (!this.closed) this.hints += 1;
  }
  finish(completed: boolean): WritingAttempt | null {
    if (this.closed) return null;
    this.closed = true;
    return {
      id: this.id,
      character: this.character,
      sourceItemId: this.sourceItemId,
      startedAt: this.startedAt,
      completedAt: new Date().toISOString(),
      totalMistakes: this.mistakes,
      totalStrokes: this.totalStrokes,
      mode: this.mode,
      hintCount: this.hints,
      completed,
      strokeDataRevision: this.revision,
    };
  }
}
