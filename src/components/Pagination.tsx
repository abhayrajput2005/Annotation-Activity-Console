"use client";

import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  selectClientPage,
  selectClientPageSize,
  selectFilteredCount,
  selectHasMoreServerData,
  selectHighestLoadedPage,
  selectTasksStatus,
} from "@/store/selectors";
import { setClientPage } from "@/store/uiSlice";
import { fetchTasksPage } from "@/store/tasksSlice";

export function Pagination() {
  const dispatch = useAppDispatch();
  const page = useAppSelector(selectClientPage);
  const pageSize = useAppSelector(selectClientPageSize);
  const filteredCount = useAppSelector(selectFilteredCount);
  const hasMoreServerData = useAppSelector(selectHasMoreServerData);
  const highestLoadedPage = useAppSelector(selectHighestLoadedPage);
  const status = useAppSelector(selectTasksStatus);

  const totalPages = Math.max(1, Math.ceil(filteredCount / pageSize));

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 bg-white p-3 text-sm">
      <div className="flex items-center gap-2">
        <button
          className="rounded border border-gray-300 px-2 py-1 disabled:opacity-40"
          onClick={() => dispatch(setClientPage(page - 1))}
          disabled={page <= 1}
        >
          Previous
        </button>
        <span>
          Page {page} of {totalPages}
        </span>
        <button
          className="rounded border border-gray-300 px-2 py-1 disabled:opacity-40"
          onClick={() => dispatch(setClientPage(page + 1))}
          disabled={page >= totalPages}
        >
          Next
        </button>
      </div>

      {hasMoreServerData && (
        <button
          className="rounded bg-gray-800 px-3 py-1 text-white disabled:opacity-40"
          onClick={() => dispatch(fetchTasksPage(highestLoadedPage + 1))}
          disabled={status === "loading"}
        >
          {status === "loading" ? "Loading more..." : "Load more tasks from server"}
        </button>
      )}
    </div>
  );
}
