// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { TutorSetting } from "@/components/settings/TutorSetting";
import { tutorDb } from "@/lib/tutor/store.client";

const sealed = { credential: "v1.sealed", baseUrl: "https://api.example.com/v1", fingerprint: "abcd1234" };

function stubServer(models: "ok" | "fail") {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url === "/api/tutor/credentials") return Response.json(sealed);
      if (models === "fail") return Response.json({ error: "Upstream refused." }, { status: 502 });
      return Response.json({ models: [{ id: "model-a" }] });
    }),
  );
}

async function submitKey() {
  render(<TutorSetting />);
  fireEvent.click(await screen.findByRole("button", { name: "Add an API provider" }));
  fireEvent.change(screen.getByLabelText("API key"), { target: { value: "sk-test-key-123" } });
  fireEvent.click(screen.getByRole("button", { name: "Save and fetch models" }));
}

beforeEach(async () => {
  await tutorDb.providers.clear();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("adding a tutor provider", () => {
  it("offers Done when the provider saved but its models could not be listed", async () => {
    stubServer("fail");
    await submitKey();
    expect(await screen.findByText(/Saved, but models could not be listed/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Done" })).toBeTruthy();
    expect(await tutorDb.providers.count()).toBe(1);
  });

  it("keeps Cancel when the provider could not be stored after sealing", async () => {
    stubServer("ok");
    vi.spyOn(tutorDb.providers, "add").mockRejectedValue(new Error("Browser storage is full."));
    await submitKey();
    expect(await screen.findByText("Browser storage is full.")).toBeTruthy();
    await waitFor(() => expect(screen.getByRole("button", { name: "Cancel" })).toBeTruthy());
    expect(screen.queryByRole("button", { name: "Done" })).toBeNull();
  });
});
