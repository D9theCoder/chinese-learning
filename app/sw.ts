import {
  Serwist,
  NetworkOnly,
  type PrecacheEntry,
  type SerwistGlobalConfig,
} from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}
declare const self: ServiceWorkerGlobalScope;

// Generic shell assets only. Private textbook API payloads are intentionally
// excluded from runtime caching; downloads will be explicitly saved in Dexie.
const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  precacheOptions: {
    cacheName: "chinese-learning-shell",
    ignoreURLParametersMatching: [
      /^lesson$/,
      /^character$/,
      /^source$/,
      /^resume$/,
    ],
  },
  skipWaiting: false,
  clientsClaim: true,
  navigationPreload: false,
  runtimeCaching: [
    {
      matcher: ({ request }) => request.destination === "document",
      handler: new NetworkOnly(),
    },
  ],
  fallbacks: {
    entries: [
      {
        url: "/offline",
        matcher: ({ request }) => request.destination === "document",
      },
    ],
  },
});
serwist.addEventListeners();
