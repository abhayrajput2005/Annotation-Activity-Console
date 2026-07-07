import {
  Assignee,
  RawAssignee,
  RawTaskPayload,
  RawTasksResponse,
  Task,
  TaskStatus,
  TaskType,
} from "./types";

/**
 * Normalization policy (documented per field, see DECISIONS.md for the summary):
 *
 * - id: coerced to string. If missing/empty after coercion, the task is UNRECOVERABLE
 *   (createEntityAdapter needs a stable key, and we have nothing to key it by) so it
 *   is dropped. This is the one case we intentionally drop data, and normalizeTasksResponse
 *   reports how many were dropped so callers can surface it rather than have it vanish silently.
 * - title: coerced to string; falls back to "Untitled task <id>" if missing/not a string.
 * - type: mapped to a known TaskType, else "unknown" with the original value preserved
 *   as rawType so nothing is lost.
 * - status: casing/spelling variants are folded to a fixed enum (see normalizeStatus).
 *   Anything unrecognized becomes "unknown" with rawStatus preserved, rather than
 *   guessing or throwing.
 * - assignee: null/undefined/malformed -> null (unassigned). We only accept an
 *   assignee whose id and name are both strings; anything else is treated as
 *   "effectively unassigned" rather than crashing on a bad shape.
 * - annotationCount: accepts number or numeric string; anything else (or NaN) falls
 *   back to 0. We do not attempt to distinguish "really zero" from "unparseable" in
 *   the type system today -- a v2 could add a `annotationCountKnown: boolean` flag
 *   if that distinction ever matters to the UI.
 * - updatedAt: accepts epoch-ms number or ISO date string, normalized to epoch-ms.
 *   Unparseable values fall back to 0 (i.e. "oldest possible"), which is a safer
 *   default than "now" -- it won't make stale/garbage data look freshly updated in
 *   a sort-by-recency view.
 * - meta: kept as-is if it's a plain object, else {}.
 */

const KNOWN_TYPES: ReadonlySet<string> = new Set(["image", "audio", "text"]);

const STATUS_MAP: Record<string, TaskStatus> = {
  todo: "todo",
  in_progress: "in_progress",
  inprogress: "in_progress",
  done: "done",
  qa: "qa",
  blocked: "blocked",
};

export function normalizeStatus(raw: unknown): { status: TaskStatus; rawStatus?: string } {
  if (typeof raw !== "string" || raw.length === 0) {
    return { status: "unknown" };
  }
  const key = raw.toLowerCase().replace(/[\s-]/g, "_");
  const mapped = STATUS_MAP[key];
  if (mapped) return { status: mapped };
  return { status: "unknown", rawStatus: raw };
}

function normalizeType(raw: unknown): { type: TaskType; rawType?: string } {
  if (typeof raw === "string" && KNOWN_TYPES.has(raw)) {
    return { type: raw as TaskType };
  }
  return { type: "unknown", rawType: typeof raw === "string" ? raw : undefined };
}

export function normalizeAssignee(raw: RawAssignee | unknown): Assignee | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== "object") return null;
  const candidate = raw as Record<string, unknown>;
  if (typeof candidate.id === "string" && typeof candidate.name === "string") {
    return { id: candidate.id, name: candidate.name };
  }
  return null;
}

function normalizeAnnotationCount(raw: unknown): number {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw === "string") {
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

export function normalizeUpdatedAt(raw: unknown): number {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw === "string") {
    const parsed = Date.parse(raw);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return 0;
}

function normalizeMeta(raw: unknown): Record<string, unknown> {
  if (raw !== null && typeof raw === "object" && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  return {};
}

function normalizeId(raw: unknown): string | null {
  if (typeof raw === "string" && raw.length > 0) return raw;
  if (typeof raw === "number" && Number.isFinite(raw)) return String(raw);
  return null;
}

function normalizeTitle(raw: unknown, id: string): string {
  if (typeof raw === "string" && raw.length > 0) return raw;
  return `Untitled task ${id}`;
}

/**
 * Normalize a single raw payload. Returns null only when the record is unrecoverable
 * (no usable id) -- every other kind of messiness is coerced into a documented default
 * rather than causing a drop or a throw.
 */
export function normalizeTask(raw: RawTaskPayload): Task | null {
  const id = normalizeId(raw?.id);
  if (id === null) return null;

  const title = normalizeTitle(raw.title, id);
  const { type, rawType } = normalizeType(raw.type);
  const { status, rawStatus } = normalizeStatus(raw.status);
  const assignee = normalizeAssignee(raw.assignee);
  const annotationCount = normalizeAnnotationCount(raw.annotationCount);
  const updatedAt = normalizeUpdatedAt(raw.updatedAt);
  const meta = normalizeMeta(raw.meta);

  const base = { id, title, status, rawStatus, assignee, annotationCount, updatedAt, meta };

  if (type === "unknown") {
    return { ...base, type: "unknown", rawType };
  }
  return { ...base, type };
}

export interface NormalizeTasksResult {
  tasks: Task[];
  droppedCount: number;
}

export function normalizeTasks(raw: RawTaskPayload[]): NormalizeTasksResult {
  const tasks: Task[] = [];
  let droppedCount = 0;
  for (const item of raw) {
    const normalized = normalizeTask(item);
    if (normalized) {
      tasks.push(normalized);
    } else {
      droppedCount += 1;
    }
  }
  return { tasks, droppedCount };
}

export interface NormalizedTasksPage {
  page: number;
  pageSize: number;
  total: number;
  tasks: Task[];
  droppedCount: number;
}

export function normalizeTasksResponse(raw: RawTasksResponse): NormalizedTasksPage {
  const { tasks, droppedCount } = normalizeTasks(raw.items ?? []);
  return {
    page: raw.page,
    pageSize: raw.pageSize,
    total: raw.total,
    tasks,
    droppedCount,
  };
}
