import { configureStore } from "@reduxjs/toolkit";
import tasksReducer, { persistCacheSnapshot } from "./tasksSlice";
import uiReducer from "./uiSlice";

export function makeStore() {
  const store = configureStore({
    reducer: {
      tasks: tasksReducer,
      ui: uiReducer,
    },
  });

  // Debounced IndexedDB persistence: we don't want every single WebSocket tick
  // (roughly every 2s) to trigger a write, so we coalesce bursts into one write.
  let timer: ReturnType<typeof setTimeout> | null = null;
  store.subscribe(() => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      persistCacheSnapshot(store.getState());
    }, 500);
  });

  return store;
}

export const store = makeStore();

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
