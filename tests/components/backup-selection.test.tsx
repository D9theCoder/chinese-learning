// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { SettingsPage } from "@/components/settings/SettingsPage";
import { previewBackup } from "@/lib/backup/backup";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/backup/backup", async (original) => ({
  ...(await original<object>()),
  parseBackup: (input: string) => JSON.parse(input),
  previewBackup: vi.fn(),
  exportData: vi.fn(),
  importData: vi.fn(),
}));
const preview = { schemaVersion: 1, exportedAt: "2026-10-15T00:00:00Z", stores: {}, restored: 0, fingerprint: "empty" };
afterEach(() => { cleanup(); vi.resetAllMocks(); });

function choose(name: string, text: () => Promise<string>) {
  fireEvent.change(screen.getByLabelText("Choose a backup to restore"), { target: { files: [{ name, size: 2, text }] } });
}

describe("backup selection safety", () => {
  it("ignores a pending older file read after an invalid replacement", async () => {
    let finish!: (text: string) => void;
    vi.mocked(previewBackup).mockResolvedValue(preview);
    render(<SettingsPage />);
    choose("slow.json", () => new Promise((resolve) => { finish = resolve; }));
    choose("invalid.json", async () => "invalid");
    expect(await screen.findByText(/Its format or records failed validation/)).toBeTruthy();
    await act(async () => finish("{}"));
    expect(screen.queryByText("slow.json")).toBeNull();
    expect(screen.queryByRole("button", { name: "Restore selected backup" })).toBeNull();
  });

  it("does not resurrect a cancelled pending preview", async () => {
    let finish!: (value: typeof preview) => void;
    vi.mocked(previewBackup).mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    render(<SettingsPage />);
    choose("pending.json", async () => "{}");
    expect(await screen.findByText("Reading the backup preview...")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cancel restore" }));
    await act(async () => finish(preview));
    expect(screen.queryByRole("button", { name: "Restore selected backup" })).toBeNull();
    expect(screen.queryByText("pending.json")).toBeNull();
  });
});
