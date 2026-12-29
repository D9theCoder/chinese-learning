import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("node:fs/promises", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs/promises")>();
  return { ...actual, readFile: vi.fn(actual.readFile) };
});
vi.mock("@/lib/corpus/version.server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/corpus/version.server")>();
  return { ...actual, computeCorpusRevision: vi.fn(actual.computeCorpusRevision) };
});
vi.mock("@/lib/corpus/repository", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/corpus/repository")>();
  return { ...actual, createRepository: vi.fn(actual.createRepository) };
});

beforeEach(() => { vi.resetModules();
    delete (globalThis as { corpusCache?: unknown }).corpusCache; vi.clearAllMocks(); });

describe("source initialization recovery", () => {
  it("loads the corpus lazily and retries after a revision read failure", async () => {
    const { computeCorpusRevision } = await import("@/lib/corpus/version.server");
    const { getRepository } = await import("@/lib/corpus/repository.server");
    expect(computeCorpusRevision).not.toHaveBeenCalled();
    vi.mocked(computeCorpusRevision).mockRejectedValueOnce(new Error("mount unavailable"));
    await expect(getRepository()).rejects.toThrow("mount unavailable");
    expect((await getRepository()).book.id).toBe("dc2-ec1");
  });

  it("retries corpus repository initialization after its source is repaired", async () => {
    const { createRepository } = await import("@/lib/corpus/repository");
    const { getRepository } = await import("@/lib/corpus/repository.server");
    vi.mocked(createRepository).mockRejectedValueOnce(new Error("mount unavailable"));
    await expect(getRepository()).rejects.toThrow("mount unavailable");
    expect((await getRepository()).book.id).toBe("dc2-ec1");
  });

  it("retries Express catalog and book loads after transient failures", async () => {
    const { readFile } = await import("node:fs/promises");
    const { createRepository } = await import("@/lib/corpus/repository");
    const { getExpressSource } = await import("@/lib/express/catalog.server");
    vi.mocked(readFile).mockRejectedValueOnce(new Error("mount unavailable"));
    await expect(getExpressSource()).rejects.toThrow("mount unavailable");
    const source = await getExpressSource();
    vi.mocked(createRepository).mockRejectedValueOnce(new Error("book unavailable"));
    await expect(source.repository("dc2-ec1")).rejects.toThrow("book unavailable");
    expect((await source.repository("dc2-ec1")).book.id).toBe("dc2-ec1");
  });
});
