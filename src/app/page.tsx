"use client";

import { useEffect } from "react";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { useTaskFeed } from "@/hooks/useTaskFeed";
import { fetchTasksPage, hydrateFromCache } from "@/store/tasksSlice";
import { selectTasksStatus, selectAllTasks } from "@/store/selectors";
import { Filters } from "@/components/Filters";
import { TaskTable } from "@/components/TaskTable";
import { Pagination } from "@/components/Pagination";
import { DetailPanel } from "@/components/DetailPanel";
import { StatusBar } from "@/components/StatusBar";

export default function Home() {
  const dispatch = useAppDispatch();
  const status = useAppSelector(selectTasksStatus);
  const tasks = useAppSelector(selectAllTasks);

  useTaskFeed();

  useEffect(() => {
    // Hydrate from cache first so a reload paints instantly, then always revalidate
    // from the network regardless of whether the cache hit -- the cache is a paint
    // optimization, never a substitute for fresh data.
    dispatch(hydrateFromCache());
    dispatch(fetchTasksPage(1));
  }, [dispatch]);

  const showEmptyState = status === "succeeded" && tasks.length === 0;
  const showInitialLoading = status === "loading" && tasks.length === 0;

  return (
    <main className="flex h-screen flex-col">
      <header className="border-b border-gray-200 bg-white px-4 py-3">
        <h1 className="text-lg font-semibold">Annotation Activity Console</h1>
      </header>

      <StatusBar />

      <div className="flex min-h-0 flex-1">
        <section className="flex min-h-0 flex-1 flex-col">
          <Filters />
          <div className="flex-1 overflow-y-auto">
            {showInitialLoading && (
              <p className="p-6 text-sm text-gray-500">Loading tasks...</p>
            )}
            {showEmptyState && (
              <p className="p-6 text-sm text-gray-500">No tasks were returned by the server.</p>
            )}
            {!showInitialLoading && !showEmptyState && <TaskTable />}
          </div>
          <Pagination />
        </section>

        <aside className="w-96 flex-shrink-0 border-l border-gray-200 bg-white">
          <DetailPanel />
        </aside>
      </div>
    </main>
  );
}
