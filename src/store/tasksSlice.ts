import { createAsyncThunk, createEntityAdapter, createSlice, PayloadAction } from "@reduxjs/toolkit";
import { normalizeAssigneeEvent, normalizeStatusEvent, normalizeTimestampEvent } from "@/lib/eventNormalize";
import { normalizeTasksResponse } from "@/lib/normalize";
import { RawTasksResponse, Task, TaskFeedEvent } from "@/lib/types";
import { readTaskCache, writeTaskCache } from "@/lib/indexeddb";
import type { RootState } from "./store";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:4000";

const tasksAdapter = createEntityAdapter<Task>();

export type FetchStatus = "idle" | "loading" | "succeeded" | "failed";
export type CacheStatus = "none" | "cached" | "fresh";
export type WsStatus = "connecting" | "connected" | "disconnected" | "reconnecting";

/**
 * A patch we couldn't apply yet because the task it targets isn't loaded. Buffered by
 * task id and replayed (in arrival order) the moment that task enters the store,
 * whether via a page fetch or a single-task fetch. This is how we handle the
 * "event references a task you haven't loaded yet" case without dropping the event.
 */
interface PendingPatch {
  status?: Task["status"];
  rawStatus?: string;
  assignee?: Task["assignee"];
  updatedAt?: number;
  annotationDelta?: number;
}

interface TasksState {
  status: FetchStatus;
  error: string | null;
  total: number;
  serverPageSize: number;
  highestLoadedPage: number;
  cacheStatus: CacheStatus;
  cachedAt: number | null;
  droppedCount: number;
  wsStatus: WsStatus;
  pendingPatches: Record<string, PendingPatch>;
}

const initialState = tasksAdapter.getInitialState<TasksState>({
  status: "idle",
  error: null,
  total: 0,
  serverPageSize: 20,
  highestLoadedPage: 0,
  cacheStatus: "none",
  cachedAt: null,
  droppedCount: 0,
  wsStatus: "disconnected",
  pendingPatches: {},
});

export const hydrateFromCache = createAsyncThunk("tasks/hydrateFromCache", async () => {
  const cached = await readTaskCache();
  return cached;
});

export const fetchTasksPage = createAsyncThunk<
  { tasks: Task[]; total: number; pageSize: number; page: number; droppedCount: number },
  number,
  { state: RootState }
>("tasks/fetchPage", async (page: number) => {
  const res = await fetch(`${API_BASE}/api/tasks?page=${page}&pageSize=20`);
  if (!res.ok) {
    throw new Error(`Failed to load tasks (page ${page}): HTTP ${res.status}`);
  }
  const raw: RawTasksResponse = await res.json();
  const normalized = normalizeTasksResponse(raw);
  return {
    tasks: normalized.tasks,
    total: normalized.total,
    pageSize: normalized.pageSize,
    page: normalized.page,
    droppedCount: normalized.droppedCount,
  };
});

function applyPendingPatch(state: ReturnType<typeof tasksAdapter.getInitialState<TasksState>>, id: string) {
  const patch = state.pendingPatches[id];
  if (!patch) return;
  const entity = state.entities[id];
  if (!entity) return;

  const changes: Partial<Task> = {};
  if (patch.status) changes.status = patch.status;
  if (patch.rawStatus) (changes as { rawStatus?: string }).rawStatus = patch.rawStatus;
  if (patch.assignee !== undefined) changes.assignee = patch.assignee;
  if (patch.updatedAt !== undefined) changes.updatedAt = patch.updatedAt;
  if (patch.annotationDelta) {
    changes.annotationCount = entity.annotationCount + patch.annotationDelta;
  }
  tasksAdapter.updateOne(state, { id, changes });
  delete state.pendingPatches[id];
}

const tasksSlice = createSlice({
  name: "tasks",
  initialState,
  reducers: {
    setWsStatus(state, action: PayloadAction<WsStatus>) {
      state.wsStatus = action.payload;
    },
    /**
     * Applies one real-time event from the WebSocket feed. If the target task isn't
     * loaded yet, the change is buffered in pendingPatches instead of discarded, and
     * gets replayed automatically once that task is loaded (see applyPendingPatch,
     * called from fetchTasksPage.fulfilled).
     */
    applyFeedEvent(state, action: PayloadAction<TaskFeedEvent>) {
      const event = action.payload;

      if (event.kind === "task.updated") {
        const { id, status: rawStatus, updatedAt: rawUpdatedAt } = event.payload;
        const { status, rawStatus: preservedRaw } = normalizeStatusEvent(rawStatus);
        const updatedAt = normalizeTimestampEvent(rawUpdatedAt);
        const entity = state.entities[id];
        if (entity) {
          tasksAdapter.updateOne(state, {
            id,
            changes: { status, rawStatus: preservedRaw, updatedAt },
          });
        } else {
          state.pendingPatches[id] = {
            ...state.pendingPatches[id],
            status,
            rawStatus: preservedRaw,
            updatedAt,
          };
        }
        return;
      }

      if (event.kind === "task.assigned") {
        const { id, assignee: rawAssignee } = event.payload;
        const assignee = normalizeAssigneeEvent(rawAssignee);
        const entity = state.entities[id];
        if (entity) {
          tasksAdapter.updateOne(state, { id, changes: { assignee } });
        } else {
          state.pendingPatches[id] = { ...state.pendingPatches[id], assignee };
        }
        return;
      }

      if (event.kind === "annotation.created") {
        const { taskId } = event.payload;
        const entity = state.entities[taskId];
        if (entity) {
          tasksAdapter.updateOne(state, {
            id: taskId,
            changes: { annotationCount: entity.annotationCount + 1 },
          });
        } else {
          const existing = state.pendingPatches[taskId];
          state.pendingPatches[taskId] = {
            ...existing,
            annotationDelta: (existing?.annotationDelta ?? 0) + 1,
          };
        }
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(hydrateFromCache.fulfilled, (state, action) => {
        if (!action.payload) return;
        // Never clobber data that's already fresher than the cache (e.g. if the network
        // fetch somehow resolved first).
        if (state.status === "succeeded") return;
        tasksAdapter.setAll(state, action.payload.tasks);
        state.total = action.payload.total;
        state.cacheStatus = "cached";
        state.cachedAt = action.payload.cachedAt;
      })
      .addCase(fetchTasksPage.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(fetchTasksPage.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.total = action.payload.total;
        state.serverPageSize = action.payload.pageSize;
        state.highestLoadedPage = Math.max(state.highestLoadedPage, action.payload.page);
        state.droppedCount += action.payload.droppedCount;
        state.cacheStatus = "fresh";
        tasksAdapter.upsertMany(state, action.payload.tasks);
        // Replay any buffered real-time events that were waiting on these tasks.
        for (const task of action.payload.tasks) {
          applyPendingPatch(state, task.id);
        }
      })
      .addCase(fetchTasksPage.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.error.message ?? "Failed to load tasks";
      });
  },
});

export const { setWsStatus, applyFeedEvent } = tasksSlice.actions;
export default tasksSlice.reducer;

export const tasksSelectors = tasksAdapter.getSelectors<RootState>((state) => state.tasks);

// Side-effect: whenever the page-1 view changes meaningfully, refresh the IndexedDB
// cache. Kept as a plain function (called from a listener in store.ts) rather than
// inside the reducer, since reducers must stay synchronous and pure.
export function persistCacheSnapshot(state: RootState) {
  const all = tasksSelectors.selectAll(state);
  // Cache a bounded, representative snapshot (first ~40 loaded tasks) rather than the
  // full accumulated set, which could grow to all 137 rows over a long session.
  void writeTaskCache(all.slice(0, 40), state.tasks.total);
}
