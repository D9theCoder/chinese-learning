import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { parseWorldPath, type WorldPath } from "@/lib/express/routes";
import { loadNodes, loadSession } from "@/lib/express/world/storage.client";

const nodeIdPattern = /^(hsk-[1-9]\d?)-(r\d{2,3})-(.+)$/u;

/** Parses a persisted node ID such as `hsk-1-r04-l2` into a WorldPath route target. */
export function parseWorldNodeId(nodeId: string): WorldPath | null {
  const match = nodeIdPattern.exec(nodeId);
  if (!match) return null;
  return parseWorldPath([match[1], match[2], match[3]]);
}

/**
 * The class for content that arrives after its screen opened (data read in the
 * browser): it settles in (`world-arrive`) instead of popping. Content that was
 * ready on the first render (remembered this session) shows at once.
 */
export function useArrival(ready: boolean): string | undefined {
  const [readyAtStart] = useState(ready);
  return !readyAtStart && ready ? "world-arrive" : undefined;
}

type StoredProgress = { rows: Awaited<ReturnType<typeof loadNodes>>; session: Awaited<ReturnType<typeof loadSession>> | null; unreadable?: boolean };

/**
 * A planet's saved nodes and the open session, live from IndexedDB. Never
 * served from a memory copy: progress changes inside the session (a level just
 * finished), and a stale "next stop" must not flash on the way back.
 */
export function useStoredProgress(planetId: string | null, ...deps: unknown[]): StoredProgress | undefined {
  return useLiveQuery(
    async () => {
      if (!planetId) return undefined;
      try {
        const [rows, session] = await Promise.all([loadNodes(planetId), loadSession()]);
        return { rows, session: session ?? null, unreadable: false };
      } catch {
        return { rows: [], session: null, unreadable: true };
      }
    },
    [planetId, ...deps],
  );
}
