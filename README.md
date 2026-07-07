# Annotation Activity Console

An internal console for annotation teams: a live-updating task list (image,
audio, text), a detail panel with a streamed AI summary, and offline-friendly
caching — built against a deliberately messy mock backend to exercise the
data/state layer, not the visual design.

Built for a frontend take-home exercise. See [`DECISIONS.md`](./DECISIONS.md)
for the full writeup of design decisions, tradeoffs, and the bug-hunt findings.

## Features

- **Typed domain model** over messy wire data — inconsistent status casing,
  mixed timestamp formats, string/number counts, nullable assignees, and
  unknown task types are all normalized at one boundary ([`src/lib/normalize.ts`](./src/lib/normalize.ts))
- **Redux Toolkit** state with `createEntityAdapter`, memoized selectors, and
  a single merge point for REST + WebSocket + cache writes
- **Real-time updates** via a custom `useTaskFeed` hook — reconnects with
  backoff, and buffers events for tasks that haven't loaded yet instead of
  dropping them
- **Streamed markdown summaries**, rendered incrementally as they arrive and
  sanitized structurally (not by string-scrubbing) so injected `<script>` /
  `onerror` payloads from the mock server are verified inert
- **IndexedDB caching** of the task list — reloads paint cached data instantly
  while revalidating from the network, with the stale/fresh state shown
  honestly in the UI
- Deliberate handling of loading, error, empty, and partial data states

## Tech stack

| | |
|---|---|
| Framework | Next.js 14 (App Router) + React 18 + TypeScript (strict) |
| State | Redux Toolkit (entity adapter, thunks, memoized selectors) |
| Styling | Tailwind CSS |
| Streaming/markdown | Server-Sent Events, `react-markdown` + `rehype-sanitize` |
| Persistence | IndexedDB via `localforage` |
| Testing | Jest + React Testing Library |

## Getting started

Requires **Node 18+** (tested on Node 22). Two processes run side by side:
the mock backend and the Next.js app.

```bash
# Terminal 1 — mock backend (REST + WebSocket + SSE), unmodified from spec
cd mock-server
npm install
npm run mock
# → http://localhost:4000  (WebSocket at ws://localhost:4000/ws)
```

```bash
# Terminal 2 — the app, from the project root
npm install
npm run dev
# → http://localhost:3000
```

The app points at `http://localhost:4000` / `ws://localhost:4000/ws` by
default. To run the mock server elsewhere, set:

```bash
NEXT_PUBLIC_API_BASE=http://your-host:4000
NEXT_PUBLIC_WS_URL=ws://your-host:4000/ws
```

### Tests

```bash
npm test
```

Covers the normalizer's messy-data edge cases, a memoized filter/sort
selector, and an RTL interaction test (changing a filter/search value hides
and shows the correct rows).

### Type-check & build

```bash
npx tsc --noEmit   # strict mode, no `any`
npm run build      # production build
```

## Project structure

```
├── mock-server/              # REST + WebSocket + SSE mock backend (unmodified)
├── buggy/
│   └── TaskTicker.tsx         # Part 2: bug-hunt component, fixed
├── src/
│   ├── app/                   # Next.js App Router entry, layout, providers
│   ├── components/            # TaskTable, Filters, Pagination, DetailPanel,
│   │                           # SummaryStream, StatusBar, StatusBadge
│   ├── hooks/
│   │   └── useTaskFeed.ts     # WebSocket subscription + reconnect logic
│   ├── lib/
│   │   ├── types.ts           # Raw wire types + clean discriminated-union domain model
│   │   ├── normalize.ts       # The one place raw payloads become clean data
│   │   ├── eventNormalize.ts  # Reuses normalize.ts rules for WS event payloads
│   │   └── indexeddb.ts       # Cache-then-revalidate task list persistence
│   └── store/
│       ├── tasksSlice.ts      # Entity-adapter state, fetch thunk, WS event merging
│       ├── uiSlice.ts         # Filters, sort, search, client pagination, selection
│       └── selectors.ts       # Memoized derived views
├── DECISIONS.md               # Design rationale, tradeoffs, bug-hunt writeup
└── README.md
```

## Known limitations

These are deliberate scoping decisions, explained further in `DECISIONS.md`,
not oversights:

- Filtering, search, and sorting operate over whatever pages have been loaded
  from the server so far, not the full dataset — the mock server only
  supports pagination, not server-side filtering, and the brief asks not to
  change its behavior.
- The following bonus items from the brief were intentionally left out in
  favor of a fully-tested core: optimistic "assign to me," list
  virtualization, `redux-persist` for UI state, a derived-metric chart, and
  caching streamed summaries.
