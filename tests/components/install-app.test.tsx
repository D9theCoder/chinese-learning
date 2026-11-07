// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { InstallApp, InstallAppProvider } from "@/components/offline/InstallApp";

let display: EventTarget & { matches: boolean };
beforeEach(() => {
  display = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal("matchMedia", () => display);
  vi.stubGlobal("isSecureContext", true);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
function view() { return render(<InstallAppProvider><InstallApp /></InstallAppProvider>); }
function offer(outcome: "accepted" | "dismissed" = "accepted", fail = false) {
  const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
    prompt: fail ? vi.fn().mockRejectedValue(new Error("blocked")) : vi.fn().mockResolvedValue(undefined),
    userChoice: Promise.resolve({ outcome }),
  });
  act(() => { window.dispatchEvent(event); });
  return event;
}
describe("browser app installation", () => {
  it("offers manual instructions without pretending a native prompt is available", () => {
    view();
    expect(screen.queryByRole("button", { name: "Install app" })).toBeNull();
    expect(screen.getByText("Install from your browser menu")).toBeTruthy();
  });
  it("opens a one-use prompt only on request and waits for installation confirmation", async () => {
    view();
    const event = offer();
    expect(event.defaultPrevented).toBe(true);
    expect(event.prompt).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Install app" }));
    expect(await screen.findByText(/Installation requested/)).toBeTruthy();
    expect(event.prompt).toHaveBeenCalledOnce();
    expect(screen.queryByRole("button", { name: "Install app" })).toBeNull();
    expect(screen.queryByText(/^App installed\./)).toBeNull();
    act(() => { window.dispatchEvent(new Event("appinstalled")); });
    expect(screen.getByText(/^App installed\./)).toBeTruthy();
    expect(screen.queryByText("Install from your browser menu")).toBeNull();
  });
  it("does not reuse a dismissed prompt and accepts a fresh browser offer", async () => {
    view();
    const dismissed = offer("dismissed");
    fireEvent.click(screen.getByRole("button", { name: "Install app" }));
    expect(await screen.findByText(/Installation cancelled/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Install app" })).toBeNull();
    const next = offer();
    fireEvent.click(screen.getByRole("button", { name: "Install app" }));
    await screen.findByText(/Installation requested/);
    expect(dismissed.prompt).toHaveBeenCalledOnce();
    expect(next.prompt).toHaveBeenCalledOnce();
  });
  it("keeps the installed state when the prompt settles after installation", async () => {
    view();
    let choose: (choice: { outcome: "accepted" | "dismissed" }) => void = () => {};
    const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
      prompt: vi.fn().mockResolvedValue(undefined),
      userChoice: new Promise<{ outcome: "accepted" | "dismissed" }>((resolve) => { choose = resolve; }),
    });
    act(() => { window.dispatchEvent(event); });
    fireEvent.click(screen.getByRole("button", { name: "Install app" }));
    expect(screen.getByText(/Complete the installation/)).toBeTruthy();
    act(() => { window.dispatchEvent(new Event("appinstalled")); });
    await act(async () => { choose({ outcome: "dismissed" }); await event.userChoice; });
    expect(screen.getByText(/^App installed\./)).toBeTruthy();
    expect(screen.queryByText(/Installation cancelled/)).toBeNull();
  });
  it("explains a failed prompt and keeps manual installation available", async () => {
    view();
    offer("accepted", true);
    fireEvent.click(screen.getByRole("button", { name: "Install app" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Try installing from your browser menu");
    expect(screen.getByText("Install from your browser menu")).toBeTruthy();
  });
  it("recognizes standalone windows and changes in display mode", () => {
    display.matches = true;
    view();
    expect(screen.getByText(/^App installed\./)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Install app" })).toBeNull();
    act(() => { display.matches = false; display.dispatchEvent(new Event("change")); });
    expect(screen.getByText("Install from your browser menu")).toBeTruthy();
  });
  it("explains the HTTPS prerequisite on insecure origins", () => {
    vi.stubGlobal("isSecureContext", false);
    view();
    expect(screen.getByText(/Open this site over HTTPS/)).toBeTruthy();
    expect(screen.queryByText("Install from your browser menu")).toBeNull();
  });
});
