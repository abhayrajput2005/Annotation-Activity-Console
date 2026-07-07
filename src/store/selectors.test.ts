import { configureStore } from "@reduxjs/toolkit";
import tasksReducer, { fetchTasksPage } from "./tasksSlice";
import uiReducer, { setFilterStatus, setSearch, setSort } from "./uiSlice";
import { selectFilteredSortedTasks } from "./selectors";
import { Task } from "@/lib/types";

function makeTask(overrides: Partial<Task>): Task {
  return {
    id: "1",
    title: "Task 1",
    type: "image",
    status: "todo",
    assignee: null,
    annotationCount: 0,
    updatedAt: 0,
    meta: {},
    ...overrides,
  } as Task;
}

function makeTestStore() {
  return configureStore({
    reducer: { tasks: tasksReducer, ui: uiReducer },
  });
}

describe("selectFilteredSortedTasks", () => {
  it("filters by status and sorts by updatedAt descending by default", () => {
    const store = makeTestStore();
    // Seed the store the same way fetchTasksPage.fulfilled would, without hitting the network.
    store.dispatch({
      type: fetchTasksPage.fulfilled.type,
      payload: {
        tasks: [
          makeTask({ id: "1", status: "done", updatedAt: 100 }),
          makeTask({ id: "2", status: "todo", updatedAt: 300 }),
          makeTask({ id: "3", status: "todo", updatedAt: 200 }),
        ],
        total: 3,
        pageSize: 20,
        page: 1,
        droppedCount: 0,
      },
    });

    store.dispatch(setFilterStatus("todo"));

    const result = selectFilteredSortedTasks(store.getState() as any);
    expect(result.map((t) => t.id)).toEqual(["2", "3"]);
  });

  it("updates when the search term changes", () => {
    const store = makeTestStore();
    store.dispatch({
      type: fetchTasksPage.fulfilled.type,
      payload: {
        tasks: [
          makeTask({ id: "1", title: "Annotate cats", updatedAt: 100 }),
          makeTask({ id: "2", title: "Label dogs", updatedAt: 200 }),
        ],
        total: 2,
        pageSize: 20,
        page: 1,
        droppedCount: 0,
      },
    });

    store.dispatch(setSearch("cats"));
    expect(selectFilteredSortedTasks(store.getState() as any).map((t) => t.id)).toEqual(["1"]);
  });

  it("sorts by annotationCount when requested", () => {
    const store = makeTestStore();
    store.dispatch({
      type: fetchTasksPage.fulfilled.type,
      payload: {
        tasks: [
          makeTask({ id: "1", annotationCount: 5, updatedAt: 100 }),
          makeTask({ id: "2", annotationCount: 20, updatedAt: 200 }),
        ],
        total: 2,
        pageSize: 20,
        page: 1,
        droppedCount: 0,
      },
    });

    store.dispatch(setSort({ field: "annotationCount", direction: "asc" }));
    expect(selectFilteredSortedTasks(store.getState() as any).map((t) => t.id)).toEqual(["1", "2"]);
  });
});
