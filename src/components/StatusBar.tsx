"use client";

import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  selectCacheStatus,
  selectCachedAt,
  selectDroppedCount,
  selectTasksError,
  selectTasksStatus,
  selectWsStatus,
} from "@/store/selectors";
import { fetchTasksPage } from "@/store/tasksSlice";

const WS_LABEL: Record<string, string> = {
  connected: "Live",
  connecting: "Connecting...",
  reconnecting: "Reconnecting...",
  disconnected: "Disconnected",
};

const WS_COLOR: Record<string, string> = {
  connected: "bg-green-500",
  connecting: "bg-yellow-500",
  reconnecting: "bg-yellow-500",
  disconnected: "bg-red-500",
};

export function StatusBar() {
  const dispatch = useAppDispatch();
  const status = useAppSelector(selectTasksStatus);
  const error = useAppSelector(selectTasksError);
  const cacheStatus = useAppSelector(selectCacheStatus);
  const cachedAt = useAppSelector(selectCachedAt);
  const droppedCount = useAppSelector(selectDroppedCount);
  const wsStatus = useAppSelector(selectWsStatus);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 bg-white px-4 py-2 text-xs text-gray-600">
      <div className="flex items-center gap-4">
        <span className="flex items-center gap-1">
          <span className={`h-2 w-2 rounded-full ${WS_COLOR[wsStatus] ?? "bg-gray-400"}`} />
          {WS_LABEL[wsStatus] ?? wsStatus}
        </span>

        {cacheStatus === "cached" && (
          <span className="rounded bg-amber-100 px-2 py-0.5 text-amber-800">
            Showing cached data{cachedAt ? ` from ${new Date(cachedAt).toLocaleTimeString()}` : ""},
            revalidating...
          </span>
        )}
        {cacheStatus === "fresh" && (
          <span className="rounded bg-green-100 px-2 py-0.5 text-green-800">Live data</span>
        )}

        {droppedCount > 0 && (
          <span className="rounded bg-red-100 px-2 py-0.5 text-red-800">
            {droppedCount} record{droppedCount === 1 ? "" : "s"} dropped (no usable id)
          </span>
        )}
      </div>

      {status === "failed" && (
        <div className="flex items-center gap-2 text-red-700">
          <span>Failed to load tasks: {error}</span>
          <button
            className="rounded border border-red-300 px-2 py-0.5"
            onClick={() => dispatch(fetchTasksPage(1))}
          >
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
