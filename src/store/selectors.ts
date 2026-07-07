import { createSelector } from "@reduxjs/toolkit";
import { Task } from "@/lib/types";
import { tasksSelectors } from "./tasksSlice";
import type { RootState } from "./store";

export const selectAllTasks = (state: RootState): Task[] => tasksSelectors.selectAll(state);
export const selectTasksStatus = (state: RootState) => state.tasks.status;
export const selectTasksError = (state: RootState) => state.tasks.error;
export const selectTasksTotal = (state: RootState) => state.tasks.total;
export const selectCacheStatus = (state: RootState) => state.tasks.cacheStatus;
export const selectCachedAt = (state: RootState) => state.tasks.cachedAt;
export const selectDroppedCount = (state: RootState) => state.tasks.droppedCount;
export const selectWsStatus = (state: RootState) => state.tasks.wsStatus;
export const selectHighestLoadedPage = (state: RootState) => state.tasks.highestLoadedPage;
export const selectServerPageSize = (state: RootState) => state.tasks.serverPageSize;

const selectFilterType = (state: RootState) => state.ui.filterType;
const selectFilterStatus = (state: RootState) => state.ui.filterStatus;
const selectSearch = (state: RootState) => state.ui.search;
const selectSortField = (state: RootState) => state.ui.sortField;
const selectSortDirection = (state: RootState) => state.ui.sortDirection;
export const selectClientPage = (state: RootState) => state.ui.clientPage;
export const selectClientPageSize = (state: RootState) => state.ui.clientPageSize;
export const selectSelectedTaskId = (state: RootState) => state.ui.selectedTaskId;

/**
 * Filter -> search -> sort, in that order, over every task currently loaded into the
 * store (across however many server pages have been fetched so far). The mock server
 * only paginates -- it does not support server-side filter/search/sort query params
 * (see the appendix comment "server-side paginate only") -- so those views are
 * necessarily computed client-side over whatever has been loaded.
 */
export const selectFilteredSortedTasks = createSelector(
  [selectAllTasks, selectFilterType, selectFilterStatus, selectSearch, selectSortField, selectSortDirection],
  (tasks, filterType, filterStatus, search, sortField, sortDirection) => {
    const term = search.trim().toLowerCase();

    let result = tasks;
    if (filterType !== "all") {
      result = result.filter((t) => t.type === filterType);
    }
    if (filterStatus !== "all") {
      result = result.filter((t) => t.status === filterStatus);
    }
    if (term.length > 0) {
      result = result.filter(
        (t) => t.title.toLowerCase().includes(term) || t.id.toLowerCase().includes(term)
      );
    }

    const sorted = [...result].sort((a, b) => {
      const diff = a[sortField] - b[sortField];
      return sortDirection === "asc" ? diff : -diff;
    });

    return sorted;
  }
);

export const selectFilteredCount = createSelector(selectFilteredSortedTasks, (tasks) => tasks.length);

export const selectPagedTasks = createSelector(
  [selectFilteredSortedTasks, selectClientPage, selectClientPageSize],
  (tasks, page, pageSize) => {
    const start = (page - 1) * pageSize;
    return tasks.slice(start, start + pageSize);
  }
);

export const selectHasMoreServerData = createSelector(
  [selectAllTasks, selectTasksTotal],
  (tasks, total) => tasks.length < total
);

export const selectSelectedTask = createSelector(
  [selectAllTasks, selectSelectedTaskId],
  (tasks, id) => (id ? tasks.find((t) => t.id === id) ?? null : null)
);
