// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { SettingsPage } from "@/components/settings/SettingsPage";

let query = "";
const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(query),
}));
beforeEach(() => {
  window.matchMedia = vi.fn().mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }) as never;
});
afterEach(() => { cleanup(); query = ""; window.location.hash = ""; replace.mockReset(); });

const layout = () => document.querySelector(".settings-layout")!;

describe("settings sections", () => {
  it("lists every section as a link that opens it by URL", () => {
    render(<SettingsPage />);
    const list = within(screen.getByRole("navigation", { name: "Settings sections" }));
    expect(list.getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Reading", "/settings?section=reading"],
      ["Study", "/settings?section=study"],
      ["Sound", "/settings?section=sound"],
      ["Appearance", "/settings?section=appearance"],
      ["Data", "/settings?section=data"],
    ]);
    expect(layout().getAttribute("data-section")).toBe("list");
  });

  it("shows the named section only, with a link back to the list", () => {
    query = "section=study";
    render(<SettingsPage />);
    expect(layout().getAttribute("data-section")).toBe("study");
    expect(screen.getByRole("link", { name: "All settings" }).getAttribute("href")).toBe("/settings");
    // Every section stays mounted; CSS hides the others below 760px.
    expect(screen.getByRole("heading", { level: 2, name: "Study" })).toBeTruthy();
  });

  it("falls back to the list for an unknown section", () => {
    query = "section=nonsense";
    render(<SettingsPage />);
    expect(layout().getAttribute("data-section")).toBe("list");
  });

  it("maps an old anchor to its section URL", () => {
    window.location.hash = "#backups";
    render(<SettingsPage />);
    expect(replace).toHaveBeenCalledWith("/settings?section=data#backups");
  });

  it("associates every setting switch with a real label element and 44px hit target", async () => {
    render(<SettingsPage />);
    const switches = screen.getAllByRole("switch");
    expect(switches.length).toBeGreaterThanOrEqual(8);
    for (const control of switches) {
      const id = control.getAttribute("id");
      expect(id).toBeTruthy();
      const label = document.querySelector<HTMLLabelElement>(`label[for="${id}"]`);
      expect(label).toBeTruthy();
      expect(control.className).toContain("after:-inset-x-[2px]");
      expect(control.className).toContain("after:-inset-y-[12px]");
      expect(control.className).toContain("focus-visible:[outline:3px_solid_var(--focus)]!");
      expect(control.className).toContain("focus-visible:outline-offset-4!");
    }
    const first = switches[0]!;
    const initial = first.getAttribute("aria-checked");
    const firstLabel = document.querySelector<HTMLLabelElement>(`label[for="${first.getAttribute("id")}"]`)!;
    fireEvent.click(firstLabel);
    await waitFor(() => expect(first.getAttribute("aria-checked")).not.toBe(initial));
  });
});
