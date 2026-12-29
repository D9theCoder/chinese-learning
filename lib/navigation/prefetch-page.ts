import type { useRouter } from "next/navigation";

type Router = ReturnType<typeof useRouter>;
type PrefetchOptions = NonNullable<Parameters<Router["prefetch"]>[1]>;

/**
 * Loads a whole page ahead of a tap. `router.prefetch` alone loads only the
 * loading state of a page the server renders on request; "full" is what
 * `<Link prefetch>` asks for.
 */
export function prefetchPage(router: Router, href: string) {
  router.prefetch(href, { kind: "full" } as unknown as PrefetchOptions);
}

/** True when the learner asked the browser to save data: then nothing loads on a guess. */
export function savesData() {
  return Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
}
