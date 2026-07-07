"use client";

import { useEffect, useRef } from "react";
import { useAppDispatch } from "@/store/hooks";
import { applyFeedEvent, setWsStatus } from "@/store/tasksSlice";
import { isTaskFeedEvent } from "@/lib/types";

const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? "ws://localhost:4000/ws";
const MAX_BACKOFF_MS = 15000;
const BASE_BACKOFF_MS = 1000;

/**
 * Subscribes to the mock server's WebSocket feed for the lifetime of the component
 * that calls it, and dispatches normalized task events into Redux as they arrive.
 *
 * Reconnect strategy: on any close/error we schedule a reconnect with exponential
 * backoff (1s, 2s, 4s, ... capped at 15s), reset to 1s on a successful open, and stop
 * entirely on unmount. This is a deliberately simple strategy -- fine for a mock feed
 * that's either up or down, though a production system would probably also want
 * jitter and a max-retry give-up state surfaced to the user.
 */
export function useTaskFeed(): void {
  const dispatch = useAppDispatch();
  const attemptRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const socketRef = useRef<WebSocket | null>(null);
  const unmountedRef = useRef(false);

  useEffect(() => {
    unmountedRef.current = false;

    function connect() {
      if (unmountedRef.current) return;
      dispatch(setWsStatus(attemptRef.current === 0 ? "connecting" : "reconnecting"));

      const socket = new WebSocket(WS_URL);
      socketRef.current = socket;

      socket.onopen = () => {
        attemptRef.current = 0;
        dispatch(setWsStatus("connected"));
      };

      socket.onmessage = (event: MessageEvent<string>) => {
        let parsed: unknown;
        try {
          parsed = JSON.parse(event.data);
        } catch {
          // Malformed frame from the server: ignore it rather than crashing the feed.
          return;
        }
        if (isTaskFeedEvent(parsed)) {
          dispatch(applyFeedEvent(parsed));
        }
      };

      socket.onclose = () => {
        if (unmountedRef.current) return;
        dispatch(setWsStatus("disconnected"));
        scheduleReconnect();
      };

      socket.onerror = () => {
        // onclose fires right after onerror for browser WebSockets, so the actual
        // reconnect scheduling lives there; this just avoids an unhandled error.
      };
    }

    function scheduleReconnect() {
      const delay = Math.min(BASE_BACKOFF_MS * 2 ** attemptRef.current, MAX_BACKOFF_MS);
      attemptRef.current += 1;
      timerRef.current = setTimeout(connect, delay);
    }

    connect();

    return () => {
      unmountedRef.current = true;
      if (timerRef.current) clearTimeout(timerRef.current);
      socketRef.current?.close();
    };
  }, [dispatch]);
}
