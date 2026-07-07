import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import tasksReducer, { fetchTasksPage } from "@/store/tasksSlice";
import uiReducer from "@/store/uiSlice";
import { Filters } from "@/components/Filters";
import { TaskTable } from "@/components/TaskTable";

function renderWithStore() {
  const store = configureStore({ reducer: { tasks: tasksReducer, ui: uiReducer } });
  store.dispatch({
    type: fetchTasksPage.fulfilled.type,
    payload: {
      tasks: [
        {
          id: "1",
          title: "Label cat photos",
          type: "image",
          status: "todo",
          assignee: null,
          annotationCount: 1,
          updatedAt: 100,
          meta: {},
        },
        {
          id: "2",
          title: "Transcribe podcast",
          type: "audio",
          status: "done",
          assignee: null,
          annotationCount: 2,
          updatedAt: 200,
          meta: {},
        },
      ],
      total: 2,
      pageSize: 20,
      page: 1,
      droppedCount: 0,
    },
  });

  return render(
    <Provider store={store}>
      <Filters />
      <TaskTable />
    </Provider>
  );
}

describe("Filters + TaskTable interaction", () => {
  it("filtering by status hides rows that don't match", async () => {
    renderWithStore();
    const user = userEvent.setup();

    expect(screen.getByText("Label cat photos")).toBeInTheDocument();
    expect(screen.getByText("Transcribe podcast")).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Filter by status"), "done");

    expect(screen.queryByText("Label cat photos")).not.toBeInTheDocument();
    expect(screen.getByText("Transcribe podcast")).toBeInTheDocument();
  });

  it("searching filters by title", async () => {
    renderWithStore();
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Search tasks"), "podcast");

    expect(screen.queryByText("Label cat photos")).not.toBeInTheDocument();
    expect(screen.getByText("Transcribe podcast")).toBeInTheDocument();
  });
});
