export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { warmRepository } = await import("@/lib/corpus/repository.server");
    // Not awaited: a missing or invalid corpus must still let the server start and
    // report the problem through the pages and /api/health.
    void warmRepository().catch(() => undefined);
  }
}
