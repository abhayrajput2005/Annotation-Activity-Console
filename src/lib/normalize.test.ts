import { normalizeTask, normalizeTasks, normalizeTasksResponse } from "./normalize";
import { RawTaskPayload } from "./types";

describe("normalizeTask", () => {
  it("normalizes a clean payload", () => {
    const raw: RawTaskPayload = {
      id: "t1",
      title: "Task 1",
      type: "image",
      status: "in_progress",
      assignee: { id: "u1", name: "Asha" },
      annotationCount: 3,
      updatedAt: "2024-06-28T00:00:00.000Z",
      meta: { priority: "high" },
    };
    const task = normalizeTask(raw);
    expect(task).toEqual({
      id: "t1",
      title: "Task 1",
      type: "image",
      status: "in_progress",
      rawStatus: undefined,
      assignee: { id: "u1", name: "Asha" },
      annotationCount: 3,
      updatedAt: Date.parse("2024-06-28T00:00:00.000Z"),
      meta: { priority: "high" },
    });
  });

  it("folds inconsistent status casing/spelling into the enum", () => {
    expect(normalizeTask({ id: "1", status: "InProgress" })?.status).toBe("in_progress");
    expect(normalizeTask({ id: "2", status: "QA" })?.status).toBe("qa");
    expect(normalizeTask({ id: "3", status: "BLOCKED" })?.status).toBe("blocked");
    expect(normalizeTask({ id: "4", status: "todo" })?.status).toBe("todo");
  });

  it("maps unrecognized status to unknown and preserves rawStatus", () => {
    const task = normalizeTask({ id: "1", status: "archived" });
    expect(task?.status).toBe("unknown");
    expect(task?.rawStatus).toBe("archived");
  });

  it("maps an unrecognized type (e.g. video) to unknown and preserves rawType", () => {
    const task = normalizeTask({ id: "1", type: "video" });
    expect(task?.type).toBe("unknown");
    if (task?.type === "unknown") {
      expect(task.rawType).toBe("video");
    }
  });

  it("parses a numeric string annotationCount", () => {
    expect(normalizeTask({ id: "1", annotationCount: "42" })?.annotationCount).toBe(42);
  });

  it("falls back annotationCount to 0 when unparseable", () => {
    expect(normalizeTask({ id: "1", annotationCount: "not-a-number" })?.annotationCount).toBe(0);
  });

  it("accepts epoch-ms number updatedAt", () => {
    expect(normalizeTask({ id: "1", updatedAt: 1719600000000 })?.updatedAt).toBe(1719600000000);
  });

  it("normalizes a null assignee to null", () => {
    expect(normalizeTask({ id: "1", assignee: null })?.assignee).toBeNull();
  });

  it("normalizes a malformed assignee object to null rather than throwing", () => {
    // @ts-expect-error deliberately malformed input to exercise the runtime guard
    expect(normalizeTask({ id: "1", assignee: { id: 123 } })?.assignee).toBeNull();
  });

  it("drops a record with no usable id", () => {
    expect(normalizeTask({ id: undefined })).toBeNull();
    expect(normalizeTask({ id: "" })).toBeNull();
  });

  it("falls back title to a generated placeholder when missing", () => {
    expect(normalizeTask({ id: "5" })?.title).toBe("Untitled task 5");
  });
});

describe("normalizeTasks / normalizeTasksResponse", () => {
  it("reports droppedCount for unrecoverable records without silently losing the rest", () => {
    const raw: RawTaskPayload[] = [{ id: "1" }, { id: undefined }, { id: "2" }];
    const result = normalizeTasks(raw);
    expect(result.tasks).toHaveLength(2);
    expect(result.droppedCount).toBe(1);
  });

  it("normalizes a full paginated response", () => {
    const result = normalizeTasksResponse({
      page: 1,
      pageSize: 20,
      total: 137,
      items: [{ id: "1" }, { id: "2" }],
    });
    expect(result.page).toBe(1);
    expect(result.total).toBe(137);
    expect(result.tasks).toHaveLength(2);
    expect(result.droppedCount).toBe(0);
  });
});
