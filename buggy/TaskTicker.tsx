// buggy/TaskTicker.tsx (fixed -- see DECISIONS.md for bug-by-bug explanations)
import React, { useEffect, useState } from "react";

type Task = { id: string; title: string; updatedAt: number };

export function TaskTicker({ apiBase }: { apiBase: string }) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  // (A) keep a running clock for "x seconds ago"
  useEffect(() => {
    const id = setInterval(() => {
      // Functional update: the interval callback is created once and closes over
      // whatever `tick` was at that time, so `setTick(tick + 1)` always computed
      // `0 + 1` forever. Using the updater form reads the latest state instead.
      setTick((t) => t + 1);
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // (B) refetch whenever selection changes
  useEffect(() => {
    // Guard against the initial render (selectedId starts null) and any later
    // deselection, both of which previously fired a request to `/api/tasks/null`.
    if (!selectedId) return;

    let cancelled = false;
    const controller = new AbortController();

    fetch(`${apiBase}/api/tasks/${selectedId}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((t: Task) => {
        if (cancelled) return; // a newer selection has already superseded this request
        setTasks((prev) => {
          // Mutating `prev` in place (the original `prev.push(t)`) both violates
          // React's immutability contract (React may skip re-rendering because the
          // array reference didn't change) and, since the same task can be
          // (re)selected more than once, silently accumulates duplicate rows.
          // Build a new array and de-dupe by id instead.
          const withoutExisting = prev.filter((existing) => existing.id !== t.id);
          return [...withoutExisting, t];
        });
      })
      .catch(() => {
        // Fetch was aborted (selection changed) or the network failed; either way
        // there's nothing to apply, so we just avoid an unhandled rejection.
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [apiBase, selectedId]);

  // (C) newest first
  // Array.prototype.sort mutates in place. Sorting `tasks` (state) directly mutates
  // the array React is holding a reference to, which can produce inconsistent
  // renders and masks the real order of updates. Sort a shallow copy instead.
  const sorted = [...tasks].sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <ul>
      {sorted.map((t) => (
        // (D) `key={i}` used the row's position in the sorted array as its React key.
        // Since this list re-sorts as new data arrives, a given task's index changes
        // between renders, so React reconciles the wrong DOM node against the wrong
        // task (stale text, misapplied click handlers). The task's own stable id is
        // the correct key.
        <li key={t.id} onClick={() => setSelectedId(t.id)}>
          {t.title} (updated {Math.floor((Date.now() - t.updatedAt) / 1000)}s ago)
        </li>
      ))}
    </ul>
  );
}
