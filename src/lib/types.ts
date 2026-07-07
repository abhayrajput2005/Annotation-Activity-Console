/**
 * Domain types.
 *
 * Two layers on purpose:
 *  - "Raw*" types describe what the mock server actually sends (messy, loosely typed,
 *    effectively `unknown` at the boundary).
 *  - The rest describe our clean internal model, which is what the rest of the app
 *    (Redux state, selectors, components) is written against. Nothing outside
 *    normalize.ts should ever see the Raw shapes.
 */

// ---------- Raw wire shapes (input to normalize.ts) ----------

/** What the mock server can technically hand us for `assignee`. */
export type RawAssignee = { id: string; name: string } | null | undefined;

/** The mock server is deliberately loose here: unknown fields, mixed casing, mixed types. */
export interface RawTaskPayload {
  id: unknown;
  title?: unknown;
  type?: unknown; // "image" | "audio" | "text" | "video" (unknown) | anything else
  status?: unknown; // inconsistent casing/spelling, e.g. "InProgress", "QA", "BLOCKED"
  assignee?: RawAssignee;
  annotationCount?: unknown; // number OR numeric string
  updatedAt?: unknown; // epoch-ms number OR ISO string
  meta?: unknown; // free-form object
}

export interface RawTasksResponse {
  page: number;
  pageSize: number;
  total: number;
  items: RawTaskPayload[];
}

// ---------- Clean internal model ----------

/**
 * Normalized status enum. The mock server sends: in_progress, InProgress, done, QA,
 * todo, BLOCKED (and could in principle send garbage). We fold all casing/spelling
 * variants into this fixed set, plus an explicit `unknown` bucket rather than
 * crashing or guessing.
 */
export type TaskStatus = "todo" | "in_progress" | "qa" | "blocked" | "done" | "unknown";

export const ALL_TASK_STATUSES: TaskStatus[] = [
  "todo",
  "in_progress",
  "qa",
  "blocked",
  "done",
  "unknown",
];

/** Known task content types, plus an explicit escape hatch for anything else (e.g. "video"). */
export type TaskType = "image" | "audio" | "text" | "unknown";

export const ALL_TASK_TYPES: TaskType[] = ["image", "audio", "text", "unknown"];

export interface Assignee {
  id: string;
  name: string;
}

/** Fields shared by every task regardless of type. */
interface TaskBase {
  id: string;
  title: string;
  status: TaskStatus;
  /** Preserves the original wire value when status/type didn't match a known bucket. */
  rawStatus?: string;
  assignee: Assignee | null;
  annotationCount: number;
  /** Always epoch-ms in our internal model; the wire format (ISO or number) is normalized away here. */
  updatedAt: number;
  meta: Record<string, unknown>;
}

/**
 * Discriminated union on `type`. Today every variant carries the same fields, but
 * modeling it as a union (rather than one flat interface with a `type` string) means
 * type-specific fields added later (e.g. image dimensions, audio duration) attach to
 * the right branch and get narrowed correctly at compile time, and TypeScript will
 * force call sites to handle new/unknown branches exhaustively.
 */
export type Task =
  | (TaskBase & { type: "image" })
  | (TaskBase & { type: "audio" })
  | (TaskBase & { type: "text" })
  | (TaskBase & { type: "unknown"; rawType?: string });

// ---------- Real-time event shapes (WebSocket) ----------

export interface TaskUpdatedEvent {
  kind: "task.updated";
  payload: { id: string; status: unknown; updatedAt: unknown };
}

export interface TaskAssignedEvent {
  kind: "task.assigned";
  payload: { id: string; assignee: RawAssignee };
}

export interface AnnotationCreatedEvent {
  kind: "annotation.created";
  payload: { taskId: string; by: string; at: unknown };
}

export type TaskFeedEvent = TaskUpdatedEvent | TaskAssignedEvent | AnnotationCreatedEvent;

/** Narrow an arbitrary parsed WS message into a TaskFeedEvent, or null if unrecognized. */
export function isTaskFeedEvent(msg: unknown): msg is TaskFeedEvent {
  if (typeof msg !== "object" || msg === null) return false;
  const kind = (msg as Record<string, unknown>).kind;
  return kind === "task.updated" || kind === "task.assigned" || kind === "annotation.created";
}
