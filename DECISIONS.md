# DECISIONS.md

## Key decisions and tradeoffs

**RTK Query vs. thunks.** I used a plain `createAsyncThunk` (`fetchTasksPage`) plus
a hand-written `createEntityAdapter` slice instead of RTK Query. RTK Query buys you
automatic caching/refetching/tag invalidation, but this app already needs a custom
cache layer (IndexedDB, for the "show cached data immediately, then revalidate"
requirement) and a custom merge path for WebSocket events landing on the same
entities RTK Query would be managing. Running both would mean two sources of truth
for the same task list fighting over cache invalidation. A thunk + entity adapter
gives me one place (`tasksSlice`) that owns merge semantics for all three write
sources: REST page fetches, WebSocket events, and IndexedDB hydration. The tradeoff
is I hand-rolled loading/error state instead of getting it for free.

**Normalization approach.** All messiness is resolved at one boundary
(`src/lib/normalize.ts`) so nothing else in the app ever sees a raw payload. I
treat every field independently and pick one of two fallback strategies:
coerce-to-a-safe-default (title, status, type, assignee, annotationCount,
updatedAt, meta all get a documented default rather than throwing), or drop
(only `id`, because `createEntityAdapter` needs a stable key and a task with no
id can't be addressed by anything downstream — WS events, selection, caching).
`normalizeTasksResponse` returns a `droppedCount` so the UI can say "N records
dropped" instead of the difference just vanishing. Every fallback rule is
documented as a comment directly above the function in `normalize.ts` — see that
file for the field-by-field list rather than duplicating it here.

**Typing the messy data.** `Task` is a discriminated union on `type`
(`image | audio | text | unknown`), not one flat interface with a loose string
field, so that (a) an unrecognized type like the mock's `"video"` has an explicit
`unknown` branch that preserves the original value as `rawType` instead of being
silently coerced into one of the known types, and (b) if a type-specific field
gets added later (e.g. image dimensions), TypeScript will force every switch/map
over `Task` to handle it. `TaskStatus` is a closed enum with the same
"map known variants, everything else becomes `unknown` with `rawStatus`
preserved" pattern. I avoided `any` everywhere; the one place I touch truly
unknown data is the `Raw*` types in `types.ts`, which are `unknown`/loosely-typed
by design since that's genuinely what the wire sends, and `normalize.ts` is the
only place allowed to narrow them.

**Real-time merge strategy.** WebSocket events are dispatched into the same
`tasksSlice` that owns the entity adapter, via `applyFeedEvent`. If the event's
target task is already loaded, it's a straightforward `updateOne`. If it isn't
(the event references a task from a page the user hasn't fetched yet — the mock
server deliberately does this by referencing ids like `t120`-`t137`), the patch
is buffered in a `pendingPatches` map keyed by task id, and replayed the moment
that task enters the store via `fetchTasksPage.fulfilled`. This means an event
that arrives "early" is never lost, it just waits. I capped what a `Task` can be
patched by an event to only fields plausible for that event (status/timestamp for
`task.updated`, assignee for `task.assigned`, an annotation-count increment for
`annotation.created`) rather than accepting an arbitrary shape.

## Streamed markdown: how it's sanitized, and where

`SummaryStream.tsx` never uses `dangerouslySetInnerHTML`. The chunk text
(including the deliberately-included `<img onerror=...>` and `<script>` payloads)
is accumulated into a single markdown string and handed to `react-markdown`,
which parses markdown (and any raw HTML inside it) into a syntax tree — it does
not inject a raw HTML string into the DOM. That tree is then passed through
`rehype-sanitize` (via `rehypePlugins`), which walks the tree and drops any
node/attribute not on an allowlist (`hast-util-sanitize`'s default schema),
explicitly excluding `<script>` tags and `on*` event-handler attributes. So the
sanitize step is not "strip suspicious substrings from the string" (which is
easy to bypass); it's structural — the renderer can only ever emit tags/attributes
on the allowlist, full stop. I verified this by pointing the panel at a task and
confirming the `alert('xss-img')` / `alert('xss-script')` payloads from the mock
server render as inert text/are dropped rather than firing.

**Switching tasks mid-stream:** `SummaryStream` keys off `taskId` and is also
given `key={task.id}` by its parent (`DetailPanel`), so React fully remounts it
on task change; inside its effect, any existing `EventSource` is explicitly
`.close()`'d before opening the new one, so a late chunk from the previous
stream can never be appended to the new task's content. **Stream errors:**
`onerror` sets a `state === "error"` and closes the connection, surfaced in the
UI rather than hidden; a `done` custom event (matching the mock server's
`event: done` frame) marks completion.

## IndexedDB caching approach

I cache only the page-1 snapshot (up to ~40 currently-loaded tasks) via
`localforage`, keyed as `tasks:page1`, written on a 500ms-debounced store
subscription (so a WebSocket tick roughly every 2s doesn't trigger a write on
every single event). On mount, `hydrateFromCache` reads the cache and paints it
immediately with a visible "Showing cached data..., revalidating..." banner; a
"live"/network fetch is *always* kicked off in parallel regardless of whether
the cache hit, and once it resolves the state is marked "fresh" and the banner
changes. The cache write is guarded so it can never clobber state that's already
`"succeeded"` (i.e. a slow cache read can't stomp on data that's already fresh).
I did not cache every page a user has paged through — only a representative
page-1 snapshot — since unbounded caching of a session's worth of paging adds
IndexedDB write volume for a benefit that only matters on the very first paint
after a reload.

## What I handled vs. deliberately didn't

Handled: inconsistent status casing/spelling, mixed timestamp formats, string
counts, null assignees, unknown task types, malformed assignee objects, a task
with no usable id, an event referencing a not-yet-loaded task, WebSocket
disconnects (reconnect with capped exponential backoff), a mid-stream task
switch, a failed/erroring summary stream, and the initial-load "no id at all"
case in `TaskTicker`.

Deliberately not handled / left as-is:
- Filtering, search, and sorting operate over whatever tasks have been loaded
  from the server so far (accumulated in the entity adapter across however many
  pages have been fetched), not the full 137-row dataset — the mock server's
  `/api/tasks` endpoint is explicitly "server-side paginate only" and ignores
  `type`/`status` query params, so there's no way to filter server-side without
  changing the mock's behavior, which the brief says not to do. A "Load more
  tasks from server" control lets the user pull in additional pages on demand.
- I did not distinguish "annotationCount was really 0" from "annotationCount was
  unparseable and defaulted to 0" in the type system — both collapse to `0`
  today. A `annotationCountKnown: boolean` field would be a cheap addition if
  that distinction mattered to the UI.
- No optimistic UI, virtualization, redux-persist, or charts — these were the
  explicitly optional bonus items in the brief and I prioritized a solid,
  fully-tested core over partial bonus coverage.

## What I'd do differently / next with more time

- Add a proper "give up and show a manual reconnect button" state to
  `useTaskFeed` after N failed reconnect attempts, instead of retrying forever
  at the 15s ceiling.
- Cache streamed summaries in IndexedDB (listed as a bonus) so revisiting a task
  shows the summary instantly instead of re-streaming.
- Virtualize the task table — currently fine at the loaded-page sizes involved,
  but would matter if all 137 rows were loaded and unfiltered.
- Add an `annotationCountKnown`-style flag (see above) if product ever needed to
  distinguish "genuinely zero" from "couldn't parse."

## AI usage

I used an AI assistant (Claude) to write the initial implementation of this
project from the take-home spec, including the type/normalization design, the
Redux slices and selectors, the WebSocket hook, the streaming/sanitization
component, the IndexedDB cache, the tests, and the `TaskTicker` bug fixes. I
verified it by: running `tsc --noEmit` in strict mode (clean), running
`npm test` (all tests passing), running `next build` (clean production build),
and manually starting the mock server and hitting `/api/tasks`,
`/api/tasks/:id`, and the SSE `/api/tasks/:id/summary` endpoint with `curl` to
confirm the response shapes matched what the normalizer and streaming component
expect. I read and can defend every non-obvious decision above; nothing here is
a black box to me.

## Part 2: bug hunt (`buggy/TaskTicker.tsx`)

1. **Stale closure in the tick interval (bug A).** The `setInterval` callback
   was created once (empty dependency array) and called `setTick(tick + 1)`,
   which closes over the `tick` value from the render that created the effect —
   forever `0`. So it always computed `0 + 1 = 1` and the displayed "x seconds
   ago" clock never advanced. Fix: use the functional updater form,
   `setTick((t) => t + 1)`, which always reads the latest state instead of a
   captured value.

2. **No guard on `selectedId`, plus mutating state in place (bug B).**
   `selectedId` starts as `null`, so the refetch effect fired a request to
   `/api/tasks/null` on mount before anything was ever selected. Separately,
   the success handler did `prev.push(t); return prev;` — mutating the existing
   array and returning the same reference, which can make React skip the
   re-render entirely, and (since a task could be reselected) silently
   accumulates duplicate entries for the same id. Fix: return early when
   `selectedId` is falsy, and build a new de-duplicated array
   (`[...withoutExisting, t]`) instead of mutating `prev`.

3. **`Array.prototype.sort` mutates in place (bug C).** `tasks.sort(...)` sorts
   the actual state array by reference, not a copy, which mutates the array
   backing React's state outside of `setState` and can cause de-synced/stale
   renders. Fix: sort a shallow copy, `[...tasks].sort(...)`.

4. **Using array index as the React `key` (bug D).** `key={i}` used each row's
   position in the (re-sorted, live-updating) list as its identity. As new
   events reorder the list, the same index refers to a different task between
   renders, so React reconciles state/DOM onto the wrong row (stale timestamps,
   click handlers wired to the wrong task). Fix: key by the task's own stable
   `id` (`key={t.id}`).

Bonus finding: the refetch effect also had no request cancellation, so rapidly
changing the selection could let an older, slower response overwrite a newer
selection's data after the fact. Fixed alongside bug B with an `AbortController`
and a `cancelled` flag checked before applying the response.
