// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { ExerciseRunner } from "@/components/exercises/ExerciseRunner";
import { db, type ExerciseAttempt } from "@/lib/storage/db.client";
import type { SourceObject } from "@/lib/corpus/content";
import { EVALUATOR_VERSION } from "@/lib/exercises/scoring";

const REVISION = "a".repeat(64);

const scorable: SourceObject = {
  id: "dc2-ec1-l04-ex02",
  exercise_type: "fill_in_the_blank",
  prompt_zh: "选择适当的词语填空",
  prompt_en: "Choose the proper words to fill in the blanks.",
  answer_status: "provided",
  answer_provenance: "owner_authored",
  scoring: { mode: "exact_items" },
  items: [
    {
      id: "dc2-ec1-l04-ex02-i01",
      number: 1,
      prompt_zh: "我学习汉语，你（ ）？",
      answers: ["呢"],
    },
    {
      id: "dc2-ec1-l04-ex02-i02",
      number: 2,
      prompt_zh: "你学习法语（ ）？",
      answers: ["吗", "呢"],
    },
  ],
};

const ungraded: SourceObject = {
  id: "dc2-ec1-l09-ex01",
  exercise_type: "drills",
  prompt_zh: "读出下面的时间",
  items: [{ number: 1, prompt_zh: "8:00" }],
  answer: null,
  answer_status: "not_provided",
};

const selfRated: SourceObject = {
  id: "dc2-ec1-l05-ex01",
  exercise_type: "writing",
  prompt_zh: "写一段自我介绍",
  answer_status: "not_provided",
};

const speaking: SourceObject = {
  id: "dc2-ec1-l04-ex03",
  exercise_type: "speaking",
  prompt_zh: "请介绍你自己",
  scoring: { mode: "transcript_match" },
  answer_status: "provided",
  answer_provenance: "owner_authored",
  items: [
    {
      id: "dc2-ec1-l04-ex03-i01",
      number: 1,
      prompt_zh: "请介绍你自己。",
      answers: ["我学习汉语"],
    },
  ],
};

const submittedAttempt: ExerciseAttempt = {
  id: "saved-scored",
  exerciseId: "dc2-ec1-l04-ex02",
  answer: "呢\n吗",
  createdAt: "2026-01-01T00:00:00.000Z",
  completed: true,
  grading: "scored",
  score: 50,
  maxPoints: 2,
  earnedPoints: 1,
  responses: [
    { itemId: "dc2-ec1-l04-ex02-i01", value: "呢" },
    { itemId: "dc2-ec1-l04-ex02-i02", value: "吗" },
  ],
  itemResults: [
    { itemId: "dc2-ec1-l04-ex02-i01", correct: true, earned: 1, max: 1 },
    { itemId: "dc2-ec1-l04-ex02-i02", correct: false, earned: 0, max: 1 },
  ],
  evaluatorVersion: EVALUATOR_VERSION,
  corpusRevision: REVISION,
};

function seedSubmittedAttempt(overrides: Partial<ExerciseAttempt> = {}) {
  return db.exerciseAttempts.put({ ...submittedAttempt, ...overrides });
}

/** Opens a Radix Select by its labelled trigger and picks a visible option. */
function chooseOption(label: string, option: string) {
  fireEvent.click(screen.getByLabelText(label));
  fireEvent.click(screen.getByRole("option", { name: option }));
}

beforeEach(async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  await db.exerciseAttempts.clear();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("scored exercise runner", () => {
  it("keeps source item numbers, checks one prompt at a time, and saves scored responses", async () => {
    const exercise = structuredClone(scorable);
    (exercise.items as SourceObject[])[0].number = 7;
    render(<ExerciseRunner exercise={exercise} revision={REVISION} />);

    // Single prompt shown at a time; choice tiles built from exercise's own answers.
    expect(await screen.findByText("Question 1 of 2")).toBeTruthy();
    expect(screen.getByText(/7\. 我学习汉语/)).toBeTruthy();
    expect(screen.queryByText(/你学习法语/)).toBeNull();
    expect(document.querySelector("textarea")).toBeNull();

    // Tap-first choice selection and ResultBand check on prompt 1
    fireEvent.click(screen.getByRole("radio", { name: "呢" }));
    fireEvent.click(screen.getByRole("button", { name: "Check answer" }));
    expect(await screen.findByText("Correct")).toBeTruthy();

    // Advance to prompt 2 and test keyboard typing toggle
    fireEvent.click(screen.getByRole("button", { name: "Next question" }));
    expect(await screen.findByText("Question 2 of 2")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Type answer" }));
    const input = screen.getByRole("textbox") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "吗" } });
    fireEvent.click(screen.getByRole("button", { name: "Check answer" }));
    expect(await screen.findByText("Correct")).toBeTruthy();

    // Recap + save attempt
    fireEvent.click(screen.getByRole("button", { name: "See recap" }));
    expect(await screen.findByText("Score 100 / 100")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Save attempt" }));
    await waitFor(async () => expect(await db.exerciseAttempts.count()).toBe(1));

    const attempts = await db.exerciseAttempts.toArray();
    expect(attempts[0]).toMatchObject({
      exerciseId: "dc2-ec1-l04-ex02",
      completed: true,
      grading: "scored",
      score: 100,
      maxPoints: 2,
      earnedPoints: 2,
      evaluatorVersion: EVALUATOR_VERSION,
      corpusRevision: REVISION,
    });
  });

  it("never discloses another prompt's answer when checking one prompt or leaving another unattempted", async () => {
    const distinctExercise: SourceObject = {
      id: "dc2-ec1-l04-ex99",
      exercise_type: "fill_in_the_blank",
      prompt_zh: "填空",
      prompt_en: "Fill in each blank.",
      answer_status: "provided",
      answer_provenance: "owner_authored",
      scoring: { mode: "exact_items" },
      options: ["苹果", "香蕉", "西瓜"],
      items: [
        { id: "ex99-i01", number: 1, prompt_zh: "我吃（ ）", answers: ["苹果"] },
        { id: "ex99-i02", number: 2, prompt_zh: "你喝（ ）", answers: ["秘密绿茶"] },
      ],
    };

    const { container } = render(<ExerciseRunner exercise={distinctExercise} revision={REVISION} />);
    await screen.findByText("Question 1 of 2");

    // Pick wrong choice on prompt 1 and check it
    fireEvent.click(screen.getByRole("radio", { name: "香蕉" }));
    fireEvent.click(screen.getByRole("button", { name: "Check answer" }));

    expect(await screen.findByText(/Answer: 苹果/)).toBeTruthy();
    // A wrong answer must never receive a completion seal; the cell stays visited only.
    const progress = screen.getByRole("progressbar");
    expect(progress.getAttribute("aria-valuetext")).toBe("Question 1 of 2, 0 finished");
    expect(progress.querySelectorAll('[data-slot="seal"]')).toHaveLength(0);
    expect(progress.querySelector('.hanzi-cell')?.getAttribute("data-state")).toBe("visited");
    // Prompt 2's accepted answer must NOT appear anywhere in the DOM.
    expect(container.textContent).not.toContain("秘密绿茶");

    // Finishing early with prompt 2 unattempted still never reveals prompt 2's answer.
    fireEvent.click(screen.getByRole("button", { name: "Finish" }));
    expect(await screen.findByText("Score 0 / 100")).toBeTruthy();
    expect(screen.getByText("Not attempted")).toBeTruthy();
    expect(container.textContent).not.toContain("秘密绿茶");
  });

  it("shows a partial score and per-item feedback when an attempted item is wrong", async () => {
    render(<ExerciseRunner exercise={scorable} revision={REVISION} />);
    await screen.findByText("Question 1 of 2");
    fireEvent.click(screen.getByRole("radio", { name: "呢" }));
    fireEvent.click(screen.getByRole("button", { name: "Check answer" }));
    await screen.findByText(/Correct/);
    expect(screen.getByRole("progressbar").getAttribute("aria-valuetext")).toBe("Question 1 of 2, 1 finished");
    expect(screen.getByRole("progressbar").querySelectorAll('[data-slot="seal"]')).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Next question" }));

    // Prompt 2: enter a wrong typed answer so it counts as attempted & missed
    fireEvent.click(screen.getByRole("button", { name: "Type answer" }));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "错" } });
    fireEvent.click(screen.getByRole("button", { name: "Check answer" }));
    const feedback = await screen.findByText(/Answer:/);
    expect(feedback.textContent).toContain("吗");
    expect(feedback.textContent).toContain("呢");
    // Only Q1 (correct) is sealed; Q2 (wrong) has no seal.
    expect(screen.getByRole("progressbar").querySelectorAll('[data-slot="seal"]')).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "See recap" }));
    expect(await screen.findByText("Score 50 / 100")).toBeTruthy();
    expect(screen.getByRole("progressbar").getAttribute("aria-valuetext")).toBe("Exercise recap, 1 of 2 finished");
    expect(screen.getByRole("progressbar").querySelectorAll('[data-slot="seal"]')).toHaveLength(1);
  });

  it("restores a submitted score, responses, and per-item results", async () => {
    await seedSubmittedAttempt();
    render(<ExerciseRunner exercise={scorable} revision={REVISION} />);
    expect(await screen.findByText("Score 50 / 100")).toBeTruthy();
    expect(screen.getAllByText(/Answer:/)).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Save attempt" })).toBeNull();
    // Viewing a restored attempt must not write a new one.
    expect(await db.exerciseAttempts.count()).toBe(1);

    fireEvent.click(screen.getByRole("button", { name: "Review questions" }));
    expect((await screen.findByRole("radio", { name: "呢" })).getAttribute("aria-checked")).toBe("true");
  });

  it("starts a fresh draft when a submitted attempt changes", async () => {
    await seedSubmittedAttempt();
    render(<ExerciseRunner exercise={scorable} revision={REVISION} />);
    await screen.findByText("Score 50 / 100");
    fireEvent.click(screen.getByRole("button", { name: "Review questions" }));
    fireEvent.click(await screen.findByRole("radio", { name: "吗" }));

    expect(screen.queryByText("Score 50 / 100")).toBeNull();
    await waitFor(async () => expect(await db.exerciseAttempts.count()).toBe(2));
    const attempts = await db.exerciseAttempts.toArray();
    expect(attempts.find((attempt) => attempt.id === "saved-scored")).toMatchObject({
      completed: true,
      grading: "scored",
      score: 50,
    });
    expect(attempts.find((attempt) => attempt.id !== "saved-scored")).toMatchObject({
      completed: false,
      grading: "ungraded",
    });
  });

  it("keeps an earlier revision's score without its per-item results", async () => {
    await seedSubmittedAttempt({ corpusRevision: "b".repeat(64) });
    render(<ExerciseRunner exercise={scorable} revision={REVISION} />);

    expect(await screen.findByText("Score 50 / 100")).toBeTruthy();
    expect(screen.queryByText(/Answer:|blanks correct/)).toBeNull();
  });

  it("keeps the previous evaluator's score without attaching obsolete correctness", async () => {
    await seedSubmittedAttempt({ evaluatorVersion: "v1" });
    render(<ExerciseRunner exercise={scorable} revision={REVISION} />);
    expect(await screen.findByText("Score 50 / 100")).toBeTruthy();
    expect(screen.queryByText(/Answer:|blanks correct/)).toBeNull();
  });

  it("starts a fresh draft on practice again", async () => {
    render(<ExerciseRunner exercise={scorable} revision={REVISION} />);
    await screen.findByText("Question 1 of 2");
    fireEvent.click(screen.getByRole("radio", { name: "呢" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("radio", { name: "吗" }));
    fireEvent.click(screen.getByRole("button", { name: "Finish" }));
    await screen.findByText("Score 100 / 100");

    fireEvent.click(screen.getByRole("button", { name: "Practice again" }));
    await waitFor(() => expect(screen.queryByText("Score 100 / 100")).toBeNull());
    expect(await screen.findByText("Question 1 of 2")).toBeTruthy();
    expect(screen.getByRole("radio", { name: "呢" }).getAttribute("aria-checked")).toBe("false");
  });

  it("keeps ungraded exercises on the free-text fallback", async () => {
    render(<ExerciseRunner exercise={ungraded} revision={REVISION} />);
    await screen.findByRole("textbox", { name: /Your response/ });
    expect(document.querySelector("textarea")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Check answers" })).toBeNull();
  });

  it("restores an ungraded response and saves an edit as a new attempt", async () => {
    await db.exerciseAttempts.put({
      id: "old-response",
      exerciseId: ungraded.id as string,
      answer: "八点",
      createdAt: "2026-01-01T00:00:00.000Z",
      completed: true,
      grading: "ungraded",
    });
    render(<ExerciseRunner exercise={ungraded} revision={REVISION} />);
    const field = (await screen.findByRole("textbox", { name: /Your response/ })) as HTMLTextAreaElement;
    expect(field.value).toBe("八点");
    fireEvent.change(field, { target: { value: "八点钟" } });
    fireEvent.click(screen.getByRole("button", { name: "Save response" }));
    await screen.findByText("Response saved. This exercise is ungraded.");
    const attempts = await db.exerciseAttempts.where("exerciseId").equals(ungraded.id as string).toArray();
    expect(attempts.find((attempt) => attempt.id === "old-response")?.answer).toBe("八点");
    expect(attempts.find((attempt) => attempt.id !== "old-response")).toMatchObject({ answer: "八点钟", completed: true, grading: "ungraded" });
  });
});

describe("self-rated and speaking exercises", () => {
  it("saves self-rated writing without a correctness score", async () => {
    render(<ExerciseRunner exercise={selfRated} revision={REVISION} />);
    const response = await screen.findByLabelText("Your response");
    fireEvent.change(response, { target: { value: "我叫小凯。" } });
    chooseOption("How did it go?", "Almost there");
    fireEvent.click(
      screen.getByRole("button", { name: "Save self-rated practice" }),
    );

    expect(
      await screen.findByText(/Saved as self-rated practice/),
    ).toBeTruthy();
    // Leaving the field after saving must not turn the saved attempt back
    // into an ungraded draft.
    fireEvent.blur(response);
    const attempts = await db.exerciseAttempts.toArray();
    expect(attempts).toHaveLength(1);
    expect(attempts[0]).toMatchObject({
      grading: "self_rated",
      selfRating: "almost",
      completed: true,
    });
    expect(attempts[0].score).toBeUndefined();
  });

  it("never requests a microphone before the learner acts", async () => {
    const getUserMedia = vi.fn();
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia },
    });
    render(<ExerciseRunner exercise={speaking} revision={REVISION} />);
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(
      await screen.findByText(/On-device speech recognition is not available/),
    ).toBeTruthy();
  });

  it("compares an edited transcript as content, not pronunciation", async () => {
    render(<ExerciseRunner exercise={speaking} revision={REVISION} />);
    fireEvent.change(await screen.findByLabelText("What you said"), {
      target: { value: "我学习汉语" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Compare content" }));

    expect(await screen.findByText("Content match 100 / 100")).toBeTruthy();
    expect(screen.getByText(/not a pronunciation or tone score/)).toBeTruthy();
    expect(screen.getByText(/100% content match estimate/)).toBeTruthy();
  });

  it("offers a usable self-rating when recognition is unsupported", async () => {
    render(<ExerciseRunner exercise={speaking} revision={REVISION} />);
    const notes = (await screen.findByLabelText(
      "What you said",
    )) as HTMLTextAreaElement;
    fireEvent.change(notes, { target: { value: "我今天很好" } });
    expect(notes.value).toBe("我今天很好");
    chooseOption("Self-rating", "Confident");
    fireEvent.click(
      screen.getByRole("button", { name: "Save self-rated practice" }),
    );

    expect(
      await screen.findByText(/Saved as self-rated speaking practice/),
    ).toBeTruthy();
    const attempts = await db.exerciseAttempts.toArray();
    expect(attempts[0]).toMatchObject({
      grading: "self_rated",
      selfRating: "confident",
      answer: "我今天很好",
    });
  });
});
