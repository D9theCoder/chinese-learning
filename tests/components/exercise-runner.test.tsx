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
import { db } from "@/lib/storage/db.client";
import type { SourceObject } from "@/lib/corpus/content";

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

beforeEach(async () => {
  await db.exerciseAttempts.clear();
});
afterEach(cleanup);

describe("scored exercise runner", () => {
  it("collects one input per item and saves a scored attempt", async () => {
    render(<ExerciseRunner exercise={scorable} revision={REVISION} />);
    const inputs = (await screen.findAllByRole("textbox")) as HTMLInputElement[];
    expect(inputs).toHaveLength(2);
    expect(document.querySelector("textarea")).toBeNull();

    fireEvent.change(inputs[0], { target: { value: "呢" } });
    fireEvent.change(inputs[1], { target: { value: "吗" } });
    fireEvent.click(screen.getByRole("button", { name: "Check answers" }));

    expect(await screen.findByText("Score 100 / 100")).toBeTruthy();
    expect(screen.getByText("2 of 2 points. This is personal practice feedback, not a textbook grade, and it does not mark the section studied.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Save attempt" }));
    expect(await screen.findByText("Attempt saved: 2 of 2 points.")).toBeTruthy();

    const attempts = await db.exerciseAttempts.toArray();
    expect(attempts).toHaveLength(1);
    expect(attempts[0]).toMatchObject({
      exerciseId: "dc2-ec1-l04-ex02",
      completed: true,
      grading: "scored",
      score: 100,
      maxPoints: 2,
      earnedPoints: 2,
      evaluatorVersion: "v1",
      corpusRevision: REVISION,
    });
  });

  it("shows a partial score and per-item feedback", async () => {
    render(<ExerciseRunner exercise={scorable} revision={REVISION} />);
    const inputs = (await screen.findAllByRole("textbox")) as HTMLInputElement[];
    fireEvent.change(inputs[0], { target: { value: "呢" } });
    fireEvent.click(screen.getByRole("button", { name: "Check answers" }));

    expect(await screen.findByText("Score 50 / 100")).toBeTruthy();
    expect(screen.getByText("Not yet. Accepted: 吗 / 呢.")).toBeTruthy();
  });

  it("starts a fresh draft on practice again", async () => {
    render(<ExerciseRunner exercise={scorable} revision={REVISION} />);
    const inputs = (await screen.findAllByRole("textbox")) as HTMLInputElement[];
    fireEvent.change(inputs[0], { target: { value: "呢" } });
    fireEvent.change(inputs[1], { target: { value: "吗" } });
    fireEvent.click(screen.getByRole("button", { name: "Check answers" }));
    await screen.findByText("Score 100 / 100");

    fireEvent.click(screen.getByRole("button", { name: "Practice again" }));
    await waitFor(() =>
      expect(screen.queryByText("Score 100 / 100")).toBeNull(),
    );
    expect(
      (screen.getAllByRole("textbox") as HTMLInputElement[]).every(
        (input) => input.value === "",
      ),
    ).toBe(true);
  });

  it("keeps ungraded exercises on the free-text fallback", async () => {
    render(<ExerciseRunner exercise={ungraded} revision={REVISION} />);
    expect(
      await screen.findByText(/No source answer key is provided/),
    ).toBeTruthy();
    expect(document.querySelector("textarea")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Check answers" })).toBeNull();
  });
});

describe("self-rated and speaking exercises", () => {
  it("saves self-rated writing without a correctness score", async () => {
    render(<ExerciseRunner exercise={selfRated} revision={REVISION} />);
    fireEvent.change(await screen.findByLabelText("Your response"), {
      target: { value: "我叫小凯。" },
    });
    fireEvent.change(screen.getByLabelText("How did it go?"), {
      target: { value: "almost" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Save self-rated practice" }),
    );

    expect(
      await screen.findByText(/Saved as self-rated practice/),
    ).toBeTruthy();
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
    fireEvent.change(await screen.findByLabelText("Self-rating"), {
      target: { value: "confident" },
    });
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
