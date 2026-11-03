// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import StrokePractice from "@/components/writing/StrokePractice";
import { loadStrokeData } from "@/lib/writing/hanzi-loader";

vi.mock("@/lib/writing/hanzi-loader", () => ({ loadStrokeData: vi.fn() }));
vi.mock("@/lib/writing/render-target", () => ({ createManagedTarget: () => undefined }));
vi.mock("hanzi-writer", () => ({
  default: { create: (_node: unknown, _character: string, options: { onLoadCharDataSuccess: () => void }) => {
    queueMicrotask(options.onLoadCharDataSuccess);
    return { updateDimensions: () => undefined, cancelQuiz: () => undefined, pauseAnimation: async () => undefined, quiz: () => undefined, hideOutline: async () => undefined, showOutline: async () => undefined };
  } },
}));
vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }));
afterEach(() => { cleanup(); vi.mocked(loadStrokeData).mockReset(); });

const geometry = { data: { strokes: ["M0 0"], medians: [[[0, 0]]] }, revision: "test" };

describe("stroke practice loading", () => {
  it("never offers Retry while a character is still loading, including on a switch", async () => {
    let finish!: (value: typeof geometry) => void;
    vi.mocked(loadStrokeData).mockResolvedValueOnce(geometry as never)
      .mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }) as never);
    const view = render(<StrokePractice character="你" />);
    expect(screen.queryByRole("button", { name: "Retry loading" })).toBeNull();
    await act(async () => undefined);
    view.rerender(<StrokePractice character="好" />);
    expect(screen.queryByRole("button", { name: "Retry loading" })).toBeNull();
    await act(async () => finish(geometry));
    expect(screen.queryByRole("button", { name: "Retry loading" })).toBeNull();
  });
  it("clears a failure message when switching to another character", async () => {
    vi.mocked(loadStrokeData).mockRejectedValueOnce(new Error("Stroke data could not be loaded."))
      .mockReturnValueOnce(new Promise(() => undefined) as never);
    const view = render(<StrokePractice character="你" />);
    expect(await screen.findByText("Stroke data could not be loaded.")).toBeTruthy();
    view.rerender(<StrokePractice character="好" />);
    expect(screen.queryByText("Stroke data could not be loaded.")).toBeNull();
    expect(screen.queryByRole("button", { name: "Retry loading" })).toBeNull();
  });
  it("offers Retry only after a load fails", async () => {
    vi.mocked(loadStrokeData).mockRejectedValueOnce(new Error("Stroke data could not be loaded."));
    render(<StrokePractice character="你" />);
    expect(await screen.findByRole("button", { name: "Retry loading" })).toBeTruthy();
  });
});
