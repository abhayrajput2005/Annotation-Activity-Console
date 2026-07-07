"use client";

import { useAppSelector } from "@/store/hooks";
import { selectSelectedTask } from "@/store/selectors";
import { StatusBadge } from "./StatusBadge";
import { SummaryStream } from "./SummaryStream";

export function DetailPanel() {
  const task = useAppSelector(selectSelectedTask);

  if (!task) {
    return (
      <div className="p-4 text-sm text-gray-500">Select a task from the table to see details.</div>
    );
  }

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-4">
      <div>
        <h2 className="text-lg font-semibold">{task.title}</h2>
        <p className="text-xs text-gray-500">{task.id}</p>
      </div>

      <dl className="grid grid-cols-2 gap-2 text-sm">
        <dt className="text-gray-500">Type</dt>
        <dd className="capitalize">
          {task.type}
          {task.type === "unknown" && task.rawType ? ` (${task.rawType})` : ""}
        </dd>

        <dt className="text-gray-500">Status</dt>
        <dd>
          <StatusBadge status={task.status} />
        </dd>

        <dt className="text-gray-500">Assignee</dt>
        <dd>{task.assignee ? task.assignee.name : "Unassigned"}</dd>

        <dt className="text-gray-500">Annotations</dt>
        <dd>{task.annotationCount}</dd>

        <dt className="text-gray-500">Updated</dt>
        <dd>{task.updatedAt ? new Date(task.updatedAt).toLocaleString() : "Unknown"}</dd>
      </dl>

      <div>
        <h3 className="mb-1 text-sm font-semibold text-gray-700">AI summary</h3>
        <SummaryStream key={task.id} taskId={task.id} />
      </div>
    </div>
  );
}
