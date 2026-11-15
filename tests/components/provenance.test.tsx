// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function renderDetails() {
  const { SourceDetails } = await import("@/components/source/SourceDetails");
  return render(<SourceDetails source={{ pdf_page: 12, printed_page: 3 }} id="dc2-ec1-l01-s01" />);
}

describe("provenance is a development tool", () => {
  it("renders Source & verification outside production", async () => {
    vi.stubEnv("NODE_ENV", "development");
    await renderDetails();
    expect(screen.getByText("Source & verification")).toBeTruthy();
  });

  it("renders nothing in a production build", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SHOW_PROVENANCE", "");
    const { container } = await renderDetails();
    expect(container.innerHTML).toBe("");
    expect(screen.queryByText("dc2-ec1-l01-s01")).toBeNull();
  });

  it("can be switched on for a staging build", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SHOW_PROVENANCE", "true");
    await renderDetails();
    expect(screen.getByText("Source & verification")).toBeTruthy();
  });
});
