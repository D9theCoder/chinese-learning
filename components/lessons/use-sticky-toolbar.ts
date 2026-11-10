"use client";

import { useLayoutEffect } from "react";
import type { RefObject } from "react";

/** Publishes the sticky toolbar height so sections keep clear of it. */
export function useStickyToolbarHeight({
  reader,
  tools,
  stickyTools,
}: {
  reader: RefObject<HTMLElement | null>;
  tools: RefObject<HTMLDivElement | null>;
  stickyTools: boolean;
}) {
  useLayoutEffect(() => {
    const article = reader.current;
    const toolbar = tools.current;
    if (!article || !toolbar) return;
    const measure = () => {
      article.style.setProperty(
        "--reader-toolbar-height",
        `${stickyTools ? toolbar.getBoundingClientRect().height : 0}px`,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(toolbar);
    return () => observer.disconnect();
  }, [stickyTools, reader, tools]);
}
