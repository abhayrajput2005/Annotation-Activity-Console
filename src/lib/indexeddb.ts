import localforage from "localforage";
import { Task } from "./types";

/**
 * Caches the most recently loaded page-1 task snapshot in IndexedDB so a reload can
 * paint something instantly instead of a blank/loading screen, while the app
 * revalidates from the network in the background. We intentionally only cache
 * page 1: it's the view a reload actually lands on, and caching every page a user
 * has paged through would grow unbounded for little benefit.
 */

const store = localforage.createInstance({
  name: "annotation-console",
  storeName: "task_cache",
});

const CACHE_KEY = "tasks:page1";

export interface TaskCacheEntry {
  tasks: Task[];
  total: number;
  cachedAt: number;
}

export async function readTaskCache(): Promise<TaskCacheEntry | null> {
  try {
    const entry = await store.getItem<TaskCacheEntry>(CACHE_KEY);
    return entry ?? null;
  } catch {
    // Corrupt cache or IndexedDB unavailable (e.g. private browsing): treat as a cache
    // miss rather than surfacing an error, since the network fetch is the source of truth.
    return null;
  }
}

export async function writeTaskCache(tasks: Task[], total: number): Promise<void> {
  const entry: TaskCacheEntry = { tasks, total, cachedAt: Date.now() };
  try {
    // localforage's IndexedDB writes are already async/non-blocking; we deliberately
    // don't await this at call sites that are on a user-visible path, so a large
    // write never blocks rendering.
    await store.setItem(CACHE_KEY, entry);
  } catch {
    // Best-effort cache; failures here should never break the app.
  }
}
