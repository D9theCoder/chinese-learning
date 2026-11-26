// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ArrivalScene, arrivalSeen } from "@/components/express/world/landing/ArrivalScene";

const lines = [
  { speaker: "ge-chan", name: "Ge-chan", text: "So this is Lantern Haven!" },
  { speaker: "xiao-deng", name: "Xiao Deng", text: "Welcome! I count every lantern." },
  { speaker: "a-zhu", name: "A-Zhu", text: "One at a time, little sprout." },
];

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe("ArrivalScene", () => {
  it("steps through the lines, names the speaker and remembers it was seen", () => {
    const done = vi.fn();
    render(<ArrivalScene planetId="hsk-1" title="Lantern Haven" lines={lines} onDone={done} />);
    expect(screen.getByRole("region", { name: "Arrival" })).toBeTruthy();
    expect(screen.getByText("So this is Lantern Haven!")).toBeTruthy();
    expect(document.querySelector('[data-cast="ge-chan"]')).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText("Xiao Deng")).toBeTruthy();
    expect(document.querySelector('[data-cast="ge-chan"]')).toBeNull();
    expect(document.querySelector('[data-cast="xiao-deng"]')).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(document.querySelector('[data-cast="a-zhu"]')).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Skip the scene" })).toBeNull();
    expect(arrivalSeen("hsk-1")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Begin" }));
    expect(done).toHaveBeenCalledOnce();
    expect(arrivalSeen("hsk-1")).toBe(true);
  });

  it("Skip leaves at once and also counts as seen", () => {
    const done = vi.fn();
    render(<ArrivalScene planetId="hsk-1" title="Lantern Haven" lines={lines} onDone={done} />);
    fireEvent.click(screen.getByRole("button", { name: "Skip the scene" }));
    expect(done).toHaveBeenCalledOnce();
    expect(arrivalSeen("hsk-1")).toBe(true);
  });
});
