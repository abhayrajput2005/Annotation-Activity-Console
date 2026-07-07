import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { TaskStatus, TaskType } from "@/lib/types";

export type SortField = "updatedAt" | "annotationCount";
export type SortDirection = "asc" | "desc";

interface UiState {
  filterType: TaskType | "all";
  filterStatus: TaskStatus | "all";
  search: string;
  sortField: SortField;
  sortDirection: SortDirection;
  clientPage: number;
  clientPageSize: number;
  selectedTaskId: string | null;
}

const initialState: UiState = {
  filterType: "all",
  filterStatus: "all",
  search: "",
  sortField: "updatedAt",
  sortDirection: "desc",
  clientPage: 1,
  clientPageSize: 10,
  selectedTaskId: null,
};

const uiSlice = createSlice({
  name: "ui",
  initialState,
  reducers: {
    setFilterType(state, action: PayloadAction<TaskType | "all">) {
      state.filterType = action.payload;
      state.clientPage = 1;
    },
    setFilterStatus(state, action: PayloadAction<TaskStatus | "all">) {
      state.filterStatus = action.payload;
      state.clientPage = 1;
    },
    setSearch(state, action: PayloadAction<string>) {
      state.search = action.payload;
      state.clientPage = 1;
    },
    setSort(state, action: PayloadAction<{ field: SortField; direction: SortDirection }>) {
      state.sortField = action.payload.field;
      state.sortDirection = action.payload.direction;
    },
    setClientPage(state, action: PayloadAction<number>) {
      state.clientPage = action.payload;
    },
    selectTask(state, action: PayloadAction<string | null>) {
      state.selectedTaskId = action.payload;
    },
  },
});

export const { setFilterType, setFilterStatus, setSearch, setSort, setClientPage, selectTask } =
  uiSlice.actions;
export default uiSlice.reducer;
