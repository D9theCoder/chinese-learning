"use client";
import { useEffect, useRef, useState } from "react";
import { cachedSource } from "@/lib/storage/source-cache";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import type { ExpressEnvelope } from "@/lib/express/types";

/**
 * The last envelope read for each URL in this tab, keyed by language. A screen
 * revisited during the session renders it at once (so its screen transition
 * shows real content, not a blank) while the fresh read runs underneath.
 */
const recent = new Map<string, unknown>();

/** Loads one Express envelope, keeping the last settled URL separate from the requested one. */
export function useResource<T>(url: string | null) {
  const [resource, setResource] = useState<
    { url: string; value: ExpressEnvelope<T> } | { url: string; error: string; status?: number } | null
  >(null);
  const [retry, setRetry] = useState(0);
  const refreshRequest = useRef(false);
  const { language } = useLanguage();
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    const refresh = refreshRequest.current;
    refreshRequest.current = false;
    cachedSource(url, { refresh })
      .then(async (response) => {
        const value = await response.json();
        if (!response.ok) {
          if (!controller.signal.aborted)
            setResource({
              url,
              error:
                response.status === 503
                  ? "The private source is unavailable. Check your connection and source mount, then retry."
                  : (value.error ?? "This material is unavailable."),
              status: response.status,
            });
        } else if (!controller.signal.aborted) {
          recent.set(`${language}|${url}`, value);
          setResource({ url, value });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setResource({
            url,
            error: "Express Learn needs a connection to your private source. Reconnect and retry.",
          });
      });
    return () => controller.abort();
  }, [url, retry, language]);
  const settled = resource?.url === url ? resource : null;
  const remembered = !settled && url ? (recent.get(`${language}|${url}`) as ExpressEnvelope<T> | undefined) : undefined;
  return {
    value: settled && "value" in settled ? settled.value : remembered,
    error: settled && "error" in settled ? settled.error : undefined,
    status: settled && "error" in settled ? settled.status : undefined,
    retry: () => {
      refreshRequest.current = true;
      setResource(null);
      setRetry((value) => value + 1);
    },
  };
}
