"use client";

import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setFilterStatus, setFilterType, setSearch } from "@/store/uiSlice";
import { ALL_TASK_STATUSES, ALL_TASK_TYPES } from "@/lib/types";

export function Filters() {
  const dispatch = useAppDispatch();
  const filterType = useAppSelector((s) => s.ui.filterType);
  const filterStatus = useAppSelector((s) => s.ui.filterStatus);
  const search = useAppSelector((s) => s.ui.search);

  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-gray-200 bg-white p-3">
      <input
        type="text"
        placeholder="Search by title or id..."
        value={search}
        onChange={(e) => dispatch(setSearch(e.target.value))}
        aria-label="Search tasks"
        className="w-56 rounded border border-gray-300 px-2 py-1 text-sm"
      />

      <label className="flex items-center gap-1 text-sm text-gray-600">
        Type
        <select
          value={filterType}
          onChange={(e) => dispatch(setFilterType(e.target.value as typeof filterType))}
          aria-label="Filter by type"
          className="rounded border border-gray-300 px-2 py-1 text-sm"
        >
          <option value="all">All</option>
          {ALL_TASK_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </label>

      <label className="flex items-center gap-1 text-sm text-gray-600">
        Status
        <select
          value={filterStatus}
          onChange={(e) => dispatch(setFilterStatus(e.target.value as typeof filterStatus))}
          aria-label="Filter by status"
          className="rounded border border-gray-300 px-2 py-1 text-sm"
        >
          <option value="all">All</option>
          {ALL_TASK_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
