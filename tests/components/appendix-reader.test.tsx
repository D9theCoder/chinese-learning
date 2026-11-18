// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { AppendixReader } from "@/app/appendices/[appendixId]/AppendixReader";
import ErrorPage from "@/app/error";
import NotFound from "@/app/not-found";
import { db } from "@/lib/storage/db.client";
import type { AppendixRecord } from "@/lib/corpus/appendix.generated";

const baseAppendix: AppendixRecord = {
  schema_version: "1.0.0",
  id: "dc2-ec1-app-lp01",
  book_id: "dc2-ec1",
  appendix_type: "summary_of_language_points",
  title: {
    zh: "语言点小结",
    en: "Summary of Language Points",
    pinyin: "Yǔyándiǎn Xiǎojié",
  },
  source: {
    source_id: "dc2-ec1-pdf",
    pdf_page_start: 174,
    pdf_page_end: 174,
    printed_page_start: 171,
    printed_page_end: 171,
  },
  completeness: "partial",
  verification: {
    status: "human_verified",
    source_origin: "textbook",
  },
  content: {
    topic_zh: "疑问句",
    topic_en: "Interrogative Sentences",
  },
};

beforeEach(async () => {
  await db.preferences.clear();
});

afterEach(() => {
  cleanup();
});

describe("AppendixReader", () => {
  it("applies reading preferences (hide-pinyin, hide-meanings, font-large) to the article", async () => {
    await db.preferences.bulkPut([
      { id: "pinyin", value: false },
      { id: "meanings", value: false },
      { id: "fontSize", value: "large" },
    ]);

    const { container } = render(<AppendixReader appendix={baseAppendix} />);
    await waitFor(() => {
      const article = container.querySelector("article.reader");
      expect(article?.className).toContain("hide-pinyin");
      expect(article?.className).toContain("hide-meanings");
      expect(article?.className).toContain("font-large");
    });
  });

  it("includes both Chinese and English in h1 and shows completeness alert only when partial", () => {
    const { rerender, container } = render(<AppendixReader appendix={baseAppendix} />);

    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading.textContent).toContain("语言点小结");
    expect(heading.textContent).toContain("Summary of Language Points");
    expect(screen.getByText(/Partial appendix:/)).toBeTruthy();

    // Subheadings inside SourceContent start at h2 directly under h1 (no skipped h1 -> h3).
    expect(container.querySelector("h3")).toBeNull();

    rerender(<AppendixReader appendix={{ ...baseAppendix, completeness: "complete" }} />);
    expect(screen.queryByText(/Partial appendix:/)).toBeNull();
    expect(screen.queryByText(/Complete appendix as recorded in the source/)).toBeNull();
  });
});

describe("Error and NotFound copy", () => {
  it("does not leak internal 'textbook files' jargon", () => {
    const { container: err } = render(<ErrorPage error={new Error("boom")} reset={() => {}} />);
    expect(err.textContent).not.toMatch(/textbook files/i);

    const { container: nf } = render(<NotFound />);
    expect(nf.textContent).not.toMatch(/textbook files/i);
  });
});
