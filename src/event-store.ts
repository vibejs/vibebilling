/**
 * Remembers which listener finished which event. Servers that share a store run each listener once
 * for each event, also after a restart.
 */
export interface EventStore {
  /**
   * Claims `key`. Only one caller gets `started`; the others get `running`, or `finished` after
   * `finish`. A key that stays claimed for minutes belongs to a server that stopped: claim it again.
   */
  start(key: string): Promise<"started" | "running" | "finished">;
  finish(key: string): Promise<void>;
  /** The listener failed. The next `start` claims `key` again. */
  release(key: string): Promise<void>;
}

const REMEMBERED_KEYS = 1000;

/** Forgets everything when the process ends, and knows nothing of other servers. */
export function memoryEventStore(): EventStore {
  const running = new Set<string>();
  const finished = new Set<string>();
  return {
    async start(key) {
      if (finished.has(key)) return "finished";
      if (running.has(key)) return "running";
      running.add(key);
      return "started";
    },
    async finish(key) {
      running.delete(key);
      finished.add(key);
      if (finished.size > REMEMBERED_KEYS) {
        finished.delete(finished.values().next().value as string);
      }
    },
    async release(key) {
      running.delete(key);
    },
  };
}
