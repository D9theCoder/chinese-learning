import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/corpus/version.server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/corpus/version.server")>();
  return { ...actual, computeCorpusRevision: vi.fn(actual.computeCorpusRevision) };
});
vi.mock("@/lib/corpus/repository", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/corpus/repository")>();
  return { ...actual, createRepository: vi.fn(actual.createRepository) };
});

beforeEach(() => { vi.resetModules(); vi.clearAllMocks(); });

describe("shared corpus registry", () => {
  it("loads one revision and one repository for the default and Express sources", async () => {
    const { getRepository } = await import("@/lib/corpus/repository.server");
    const { getExpressSource } = await import("@/lib/express/catalog.server");
    const { createRepository } = await import("@/lib/corpus/repository");
    const { computeCorpusRevision } = await import("@/lib/corpus/version.server");
    const [repository, source] = await Promise.all([getRepository(), getExpressSource()]);
    expect(await source.repository("dc2-ec1")).toBe(repository);
    expect(vi.mocked(computeCorpusRevision)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(createRepository)).toHaveBeenCalledTimes(1);
  });
});
