import { TaskStatus } from "@/lib/types";

const STYLES: Record<TaskStatus, string> = {
  todo: "bg-gray-200 text-gray-800",
  in_progress: "bg-blue-100 text-blue-800",
  qa: "bg-purple-100 text-purple-800",
  blocked: "bg-red-100 text-red-800",
  done: "bg-green-100 text-green-800",
  unknown: "bg-yellow-100 text-yellow-800",
};

const LABELS: Record<TaskStatus, string> = {
  todo: "To do",
  in_progress: "In progress",
  qa: "QA",
  blocked: "Blocked",
  done: "Done",
  unknown: "Unknown",
};

export function StatusBadge({ status }: { status: TaskStatus }) {
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${STYLES[status]}`}>
      {LABELS[status]}
    </span>
  );
}
