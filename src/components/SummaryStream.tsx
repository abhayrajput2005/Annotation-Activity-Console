"use client";

import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:4000";

type StreamState = "idle" | "streaming" | "done" | "error";

/**
 * Sanitization: react-markdown parses the raw string into an MDAST/HAST tree; it does
 * NOT use dangerouslySetInnerHTML anywhere in this component (that's the actual XSS
 * vector we're avoiding). rehype-sanitize then walks the resulting HAST and strips
 * any node/attribute not on the allowlist below -- in particular <script> tags and
 * on* event-handler attributes like onerror, which is exactly what the mock server's
 * untrusted chunks try to inject. We deliberately do NOT pass `skipHtml={false}`
 * with a permissive schema; raw HTML in the markdown source is parsed as HTML nodes
 * and then sanitized like everything else, never executed.
 */
const sanitizeSchema = {
  ...defaultSchema,
  tagNames: (defaultSchema.tagNames ?? []).filter((tag) => tag !== "script"),
};

export function SummaryStream({ taskId }: { taskId: string }) {
  const [content, setContent] = useState("");
  const [state, setState] = useState<StreamState>("idle");
  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    // Cancel any in-flight stream from a previously selected task before starting
    // the new one, so late chunks from the old stream can never land on screen.
    eventSourceRef.current?.close();
    setContent("");
    setState("streaming");

    const es = new EventSource(`${API_BASE}/api/tasks/${taskId}/summary`);
    eventSourceRef.current = es;

    es.onmessage = (event) => {
      try {
        const chunk: string = JSON.parse(event.data);
        setContent((prev) => prev + chunk);
      } catch {
        // Malformed frame: skip it, don't break the whole stream.
      }
    };

    es.addEventListener("done", () => {
      setState("done");
      es.close();
    });

    es.onerror = () => {
      setState((prevState) => (prevState === "done" ? prevState : "error"));
      es.close();
    };

    return () => {
      es.close();
    };
  }, [taskId]);

  return (
    <div>
      <div className="mb-2 flex items-center gap-2 text-xs text-gray-500">
        {state === "streaming" && (
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 animate-pulse rounded-full bg-blue-500" />
            Streaming summary...
          </span>
        )}
        {state === "done" && <span>Summary complete.</span>}
        {state === "error" && <span className="text-red-600">Summary stream failed.</span>}
      </div>
      <div className="prose prose-sm max-w-none rounded border border-gray-200 bg-white p-3">
        <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[[rehypeSanitize, sanitizeSchema]]}>
          {content || (state === "streaming" ? "_Waiting for first chunk..._" : "")}
        </ReactMarkdown>
      </div>
    </div>
  );
}
