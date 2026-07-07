"use client";

import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { selectPagedTasks, selectFilteredCount } from "@/store/selectors";
import { setSort, selectTask } from "@/store/uiSlice";
import { StatusBadge } from "./StatusBadge";
import { SortField } from "@/store/uiSlice";

function SortHeader({ field, label }: { field: SortField; label: string }) {
  const dispatch = useAppDispatch();
  const sortField = useAppSelector((s) => s.ui.sortField);
  const sortDirection = useAppSelector((s) => s.ui.sortDirection);
  const active = sortField === field;

  return (
    <th
      scope="col"
      className="cursor-pointer select-none px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-500"
      onClick={() =>
        dispatch(
          setSort({
            field,
            direction: active && sortDirection === "desc" ? "asc" : "desc",
          })
        )
      }
    >
      {label} {active ? (sortDirection === "desc" ? "\u2193" : "\u2191") : ""}
    </th>
  );
}

export function TaskTable() {
  const dispatch = useAppDispatch();
  const rows = useAppSelector(selectPagedTasks);
  const filteredCount = useAppSelector(selectFilteredCount);
  const selectedTaskId = useAppSelector((s) => s.ui.selectedTaskId);

  if (filteredCount === 0) {
    return <p className="p-6 text-sm text-gray-500">No tasks match the current filters.</p>;
  }

  return (
    <table className="w-full border-collapse text-sm">
      <thead className="border-b border-gray-200 bg-gray-50">
        <tr>
          <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
            Title
          </th>
          <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
            Type
          </th>
          <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
            Status
          </th>
          <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
            Assignee
          </th>
          <SortHeader field="annotationCount" label="Annotations" />
          <SortHeader field="updatedAt" label="Updated" />
        </tr>
      </thead>
      <tbody>
        {rows.map((task) => (
          <tr
            key={task.id}
            onClick={() => dispatch(selectTask(task.id))}
            aria-selected={task.id === selectedTaskId}
            className={`cursor-pointer border-b border-gray-100 hover:bg-blue-50 ${
              task.id === selectedTaskId ? "bg-blue-50" : ""
            }`}
          >
            <td className="px-3 py-2">{task.title}</td>
            <td className="px-3 py-2 capitalize">{task.type}</td>
            <td className="px-3 py-2">
              <StatusBadge status={task.status} />
            </td>
            <td className="px-3 py-2">{task.assignee ? task.assignee.name : "Unassigned"}</td>
            <td className="px-3 py-2">{task.annotationCount}</td>
            <td className="px-3 py-2 text-gray-500">
              {task.updatedAt ? new Date(task.updatedAt).toLocaleString() : "Unknown"}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
