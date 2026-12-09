# Cron Explainer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a "Cron Explainer" tool that parses a standard 5-field cron expression live, explains it in English with a per-field breakdown, and lists the next 10 runs in local time or UTC.

**Architecture:** Pure, Vue-free functions in `src/utils/cron.ts` (parse → describe → next runs) with types in `src/types/cron.ts`. A composable `use-cron.ts` derives everything from the input text and a zone toggle. `CronView.vue` only wires the composable to the template, following the Timestamp Converter's layout and theme classes.

**Tech Stack:** Vue 3 `<script setup>`, TypeScript, Tailwind, Vitest + `@vue/test-utils` (happy-dom). No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-08-cron-explainer-design.md`

## Global Constraints

- No new runtime or dev dependencies.
- UI text and all code/comments in English. No ticket numbers in comments.
- Every test body uses `// given`, `// when`, `// then` comments in that order (`// when / then` only when the act is the assertion).
- Interfaces over types where possible; no enums (use string-literal unions or maps); `function` keyword for pure functions; named exports.
- Exactly 5 fields; minute 0–59, hour 0–23, day of month 1–31, month 1–12, day of week 0–7 (0 and 7 = Sunday).
- Next runs: 10 runs, strictly after "now", search horizon 5 years, default zone Local.
- Copy confirmation visible for 2 seconds (2000 ms).
- Commits: one commit per task, message format `VETALL-XXXX - <description>`. **The implementer executing this plan** stages the task's files and runs `git commit` itself once that task's tests pass, then moves on to the next task. Never use `--no-verify` or amend previous commits. Commit messages carry no co-author or tool attribution trailers. Replace `XXXX` with the ticket number.

## Commit sequence

| # | When | Message |
|---|---|---|
| 0 | Before Task 1 | `VETALL-XXXX - Add Cron Explainer design spec and implementation plan` |
| 1 | After Task 1 | `VETALL-XXXX - Add cron expression parser` |
| 2 | After Task 2 | `VETALL-XXXX - Calculate next cron run times` |
| 3 | After Task 3 | `VETALL-XXXX - Describe cron expressions in plain English` |
| 4 | After Task 4 | `VETALL-XXXX - Add cron explainer composable and examples` |
| 5 | After Task 5 | `VETALL-XXXX - Add Cron Explainer view and register the tool` |

## Review Focus

1. **"Now" has seconds or lands exactly on a match** — with now = 09:00:30 or 09:00:00.000 and `0 9 * * *`, the first run is tomorrow 09:00, never today 09:00. → Task 2.
2. **Day 31 / 30 in short months** — `0 0 31 * *` skips April, June, September, November and February instead of rolling into the next month's 1st. → Task 2.
3. **DST in Local mode** — a wall-clock time removed by spring-forward does not run, and a repeated hour in fall-back produces each wall time once. → Task 2.
4. **Casing and whitespace** — `  @DAILY  `, `0  9 * jan-mar mon-fri`, and tab separators parse the same as their canonical forms. → Task 1.
5. **Steps larger than the range and Sunday as 7** — `*/90 * * * *` is valid and runs at minute 0 only; `0 0 * * 7` runs on Sundays. → Tasks 1 and 2.

---

### Task 0: Commit the spec and plan

- [ ] **Step 1: Stage**

```bash
git add docs/superpowers/specs/2026-12-08-cron-explainer-design.md docs/superpowers/plans/2026-12-08-cron-explainer.md
```

- [ ] **Step 2: Commit**

```bash
git commit -m "VETALL-XXXX - Add Cron Explainer design spec and implementation plan"```

---

### Task 1: Types and parser

**Files:**
- Create: `src/types/cron.ts`
- Create: `src/utils/cron.ts`
- Test: `test/utils/cron-parse.spec.ts`

**Interfaces:**
- Produces (in `src/types/cron.ts`):

```ts
export type CronFieldName = 'minute' | 'hour' | 'dayOfMonth' | 'month' | 'dayOfWeek'
export type CronZone = 'local' | 'utc'

/** One comma-separated item, normalised. `*` is { start: min, end: max, step: 1, isWildcard: true }. */
export interface CronFieldItem {
  start: number
  end: number
  step: number
  isWildcard: boolean
}

export interface CronFieldOk {
  ok: true
  name: CronFieldName
  raw: string
  items: CronFieldItem[]
  /** Sorted, unique. Day of week folds 7 into 0. */
  values: number[]
}

export interface CronFieldError {
  ok: false
  name: CronFieldName
  raw: string
  error: string
}

export type CronField = CronFieldOk | CronFieldError

export interface CronSchedule {
  minute: number[]
  hour: number[]
  dayOfMonth: number[]
  month: number[]
  dayOfWeek: number[]
  /** Field text starts with `*` (Vixie's DOM_STAR / DOW_STAR). */
  isDayOfMonthStarred: boolean
  isDayOfWeekStarred: boolean
}

export interface CronParseSuccess {
  ok: true
  /** Macro as typed, lower-cased (e.g. "@daily"), or null. */
  macro: string | null
  fields: CronFieldOk[]
  schedule: CronSchedule
}

export interface CronParseFailure {
  ok: false
  /** Expression-level error (field count, @reboot, unknown macro); null when the errors are per field. */
  error: string | null
  /** Empty when `error` is set; otherwise all five fields, at least one failing. */
  fields: CronField[]
}

export type CronParseResult = CronParseSuccess | CronParseFailure
```

- Produces (in `src/utils/cron.ts`): `export function parseCron(input: string): CronParseResult` and `export const CRON_FIELD_LABELS: Record<CronFieldName, string>` = `{ minute: 'minute', hour: 'hour', dayOfMonth: 'day of month', month: 'month', dayOfWeek: 'day of week' }`.

- [ ] **Step 1: Write the failing tests in `test/utils/cron-parse.spec.ts`**

Success cases (assert `ok: true` and the listed `schedule` / `fields` values):

| Input | Assertion |
|---|---|
| `*/15 9-17 * * 1-5` | minute `[0,15,30,45]`, hour `[9..17]`, dayOfWeek `[1,2,3,4,5]`, `isDayOfMonthStarred` true, `isDayOfWeekStarred` false |
| `0 0 1,15 * *` | dayOfMonth `[1,15]` |
| `5-20/5 * * * *` | minute `[5,10,15,20]` |
| `10/20 * * * *` | minute `[10,30,50]`; item `{ start: 10, end: 59, step: 20, isWildcard: false }` |
| `0 0 * JAN-mar *` | month `[1,2,3]` |
| `0 0 * * FRI-SUN` | dayOfWeek `[0,5,6]` |
| `0 0 * * 7` | dayOfWeek `[0]` |
| `*/90 * * * *` | minute `[0]` |
| `0 0 */2 * 1` | `isDayOfMonthStarred` true, dayOfMonth odd days 1..31 |
| `  @DAILY  ` | `macro: '@daily'`, fields raw `['0','0','*','*','*']` |
| `@annually`, `@yearly` | both → raw `['0','0','1','1','*']` |
| `@monthly` / `@weekly` / `@midnight` / `@hourly` | `0 0 1 * *` / `0 0 * * 0` / `0 0 * * *` / `0 * * * *` |
| `0\t9  * jan-mar mon-fri` | same schedule as `0 9 * 1-3 1-5` |

Failure cases (exact messages):

| Input | Expected |
|---|---|
| `* * *` | `error: 'Expected 5 fields (minute hour day-of-month month day-of-week), got 3.'`, `fields: []` |
| `@reboot` | `error: '@reboot runs once at startup and has no schedule to explain.'` |
| `@foo` | `error: 'Unknown macro "@foo".'` |
| `0 25 * * *` | hour field error `'hour: 25 is out of range (0–23).'`, `error: null`, other 4 fields `ok: true` |
| `99 25 * * *` | minute **and** hour both `ok: false` (all invalid fields reported) |
| `0 17-9 * * *` | `'hour: range 17-9 is reversed; the start must not be greater than the end.'` |
| `0 0 * * 5-0` | `'day of week: range 5-0 is reversed; use 5-7 to wrap to Sunday.'` |
| `*/0 * * * *` | `'minute: step "0" must be a whole number of at least 1.'` |
| `*/x * * * *` | `'minute: step "x" must be a whole number of at least 1.'` |
| `1,,2 * * * *` | `'minute: empty item in list "1,,2".'` |
| `0 0 * FOO *` | `'month: "FOO" is not a valid value.'` |
| `0 MON * * *` | `'hour: "MON" is not a valid value.'` |

- [ ] **Step 2: Run** `npx vitest run test/utils/cron-parse.spec.ts` — expected FAIL (module not found).

- [ ] **Step 3: Implement types and `parseCron`**

Trim, split on `/\s+/`. Macros are matched case-insensitively before the field-count check. Names (`JAN`–`DEC`, `SUN`–`SAT`) are case-insensitive and only valid in their own field; `SUN` resolves to 7 when it is the **end** of a range, 0 otherwise. A numeric `7` is allowed in day of week and folds to 0 in `values`. Starred flags come from the raw text starting with `*`.

- [ ] **Step 4: Run** `npx vitest run test/utils/cron-parse.spec.ts` — expected PASS.

- [ ] **Step 5: Stage**

```bash
git add src/types/cron.ts src/utils/cron.ts test/utils/cron-parse.spec.ts
```

- [ ] **Step 6: Commit**

```bash
git commit -m "VETALL-XXXX - Add cron expression parser"```

---

### Task 2: Next runs

**Files:**
- Modify: `src/types/cron.ts`, `src/utils/cron.ts`
- Test: `test/utils/cron-next-runs.spec.ts`

**Interfaces:**
- Consumes: `CronSchedule`, `CronZone`, `parseCron` (Task 1).
- Produces:

```ts
export interface CronRunsResult {
  /** Epoch ms of each run, ascending. */
  runs: number[]
  /** True when the 5-year horizon was reached before `count` runs were found. */
  isExhausted: boolean
}
export function nextRuns(schedule: CronSchedule, fromMs: number, count: number, zone: CronZone): CronRunsResult
/** "Mon 2026-12-14 09:00" in the given zone. */
export function formatRun(ms: number, zone: CronZone): string
```

- [ ] **Step 1: Write the failing tests** (all UTC unless stated; build schedules with `parseCron(...)`; `from = Date.UTC(...)`)

| Case | Expectation |
|---|---|
| `0 9 * * *`, from 2026-12-08 09:00:30Z | first run 2026-12-09T09:00Z |
| `0 9 * * *`, from 2026-12-08 09:00:00.000Z | first run 2026-12-09T09:00Z |
| `*/15 9-17 * * 1-5`, from Tue 2026-12-08 17:50Z, count 3 | Wed 09:00, 09:15, 09:30 |
| `0 0 31 * *`, from 2026-01-01Z, count 7 | Jan, Mar, May, Jul, Aug, Oct, Dec 31 of 2026 |
| `0 0 30 2 *`, from 2026-12-08Z, count 10 | `runs: []`, `isExhausted: true` |
| `0 0 29 2 *`, from 2026-12-08Z, count 10 | exactly `[2028-02-29T00:00Z]` (2032 is beyond the 5-year horizon), `isExhausted: true` |
| `0 0 1 * 1` (OR), from 2026-12-01T00:00:30Z, count 3 | 2026-12-07, 2026-12-14, 2026-12-21 (Mondays) |
| `0 0 1 * 1` (OR), from 2026-12-28T00:00:30Z, count 2 | 2027-01-01 (Friday, day 1), 2027-01-04 (Monday) |
| `0 0 */2 * 1` (AND), from 2026-12-01Z, count 2 | Mondays on odd days only: 2026-12-07, 2026-12-21 |
| `0 0 * * 0` and `0 0 * * 7` | same runs (Sundays) |
| `*/90 * * * *`, count 2 | consecutive hours at :00 |
| `0 23 31 12 *`, from 2026-12-31T23:30Z | 2027-12-31T23:00Z (year rollover) |
| `0 9 * * *`, `zone: 'local'`, with `process.env.TZ = 'America/New_York'` (restore in `afterEach`) | first run's UTC hour is 14 in December |
| DST spring-forward, TZ `America/New_York`, `30 2 * * *` from 2027-03-13T12:00Z local mode, count 2 | 2027-03-15 02:30 local and 2027-03-16 (2027-03-14 skipped) |
| DST fall-back, TZ `America/New_York`, `30 1 * * *` from 2027-11-06T12:00Z, count 2 | 2027-11-07 01:30 appears once, next is 2027-11-08 |
| `formatRun(Date.UTC(2026,11,14,9,0), 'utc')` | `'Mon 2026-12-14 09:00'` |

- [ ] **Step 2: Run** `npx vitest run test/utils/cron-next-runs.spec.ts` — expected FAIL.

- [ ] **Step 3: Implement `nextRuns` and `formatRun`**

Use zone-specific accessors (`getUTC*`/`setUTC*` vs `get*`/`set*`). Jump field by field; never iterate minute by minute through non-matching days:

```
t = start of the minute after fromMs (always > fromMs)
horizon = fromMs shifted +5 years
lastWall = -Infinity            // wall-clock key y*1e8 + mo*1e6 + d*1e4 + h*100 + mi
while runs.length < count and t < horizon:
  if month(t) ∉ months      → t = 1st of next month 00:00; continue
  if !dayMatches(t)         → t = next day 00:00; continue
  if hour(t) ∉ hours        → t = next allowed hour today at :00, else next day 00:00; continue
  if minute(t) ∉ minutes    → t = next allowed minute this hour, else next hour :00; continue
  if wallKey(t) > lastWall  → push t; lastWall = wallKey(t)
  t += 60_000
dayMatches = (domStarred || dowStarred) ? (domOk && dowOk) : (domOk || dowOk)
```

Every jump re-enters the loop so all fields are re-checked; this is what makes DST-skipped times fall through and the `lastWall` guard is what de-duplicates a repeated hour.

- [ ] **Step 4: Run** `npx vitest run test/utils/cron-next-runs.spec.ts` — expected PASS.

- [ ] **Step 5: Stage**

```bash
git add src/types/cron.ts src/utils/cron.ts test/utils/cron-next-runs.spec.ts
```

- [ ] **Step 6: Commit**

```bash
git commit -m "VETALL-XXXX - Calculate next cron run times"```

---

### Task 3: Description and breakdown

**Files:**
- Modify: `src/types/cron.ts`, `src/utils/cron.ts`
- Test: `test/utils/cron-describe.spec.ts`

**Interfaces:**
- Consumes: `CronParseResult`, `CronParseSuccess`, `CronFieldOk`, `CRON_FIELD_LABELS` (Task 1).
- Produces:

```ts
export interface CronDescription {
  summary: string
  /** Set only when the OR day rule applies. */
  dayRuleNote: string | null
}
export interface CronBreakdownRow {
  name: CronFieldName
  label: string          // from CRON_FIELD_LABELS
  raw: string
  meaning: string | null // null when the field failed
  error: string | null
}
export function describeCron(result: CronParseSuccess): CronDescription
export function describeField(field: CronFieldOk): string
/** Five rows for any result that has fields; [] for expression-level errors. */
export function buildBreakdown(result: CronParseResult): CronBreakdownRow[]
```

- [ ] **Step 1: Write the failing tests** (exact strings)

`describeCron(parseCron(x)).summary`:

| Input | Summary |
|---|---|
| `*/15 9-17 * * 1-5` | `Every 15 minutes, between 09:00 and 17:59, Monday through Friday.` |
| `0 0 * * *` and `@daily` | `At 00:00 every day.` |
| `0 * * * *` | `At minute 0 past every hour.` |
| `30 9 * * 1` | `At 09:30 on Monday.` |
| `*/5 * * * *` | `Every 5 minutes.` |
| `0 0 1 * 1` | `At 00:00 on day 1 of the month or on Monday.` |
| `0 0 */2 * 1` | `At 00:00 on every 2nd day of the month if it is also a Monday.` |

`dayRuleNote`: `0 0 1 * 1` → `Runs on day 1 of the month or on Monday, not only when both coincide.`; `0 0 */2 * 1` and `30 9 * * 1` → `null`.

`describeField` (by field of `*/15 9-17 * * 1-5`): minute `every 15 minutes`, hour `09 through 17`, day of month `every day`, month `every month`, day of week `Monday through Friday`. Also `0 0 * JAN,MAR *` month → `January, March`; `0 0 * * FRI-SUN` → `Friday through Sunday`.

`buildBreakdown(parseCron('99 25 * * *'))` → 5 rows; rows 0–1 have `meaning: null` and their errors; row 2 has `meaning: 'every day'`, `error: null`. `buildBreakdown(parseCron('* *'))` → `[]`.

- [ ] **Step 2: Run** `npx vitest run test/utils/cron-describe.spec.ts` — expected FAIL.

- [ ] **Step 3: Implement** the three functions from `items` (not `values`), so ranges and steps read as typed. Times are 24-hour `HH:mm`; a single minute + single hour collapse to `At HH:mm`. Any shape not pinned above may use plainer wording, but must never omit a restricted field.

- [ ] **Step 4: Run** `npx vitest run test/utils/cron-describe.spec.ts` — expected PASS.

- [ ] **Step 5: Stage**

```bash
git add src/types/cron.ts src/utils/cron.ts test/utils/cron-describe.spec.ts
```

- [ ] **Step 6: Commit**

```bash
git commit -m "VETALL-XXXX - Describe cron expressions in plain English"```

---

### Task 4: Examples and composable

**Files:**
- Create: `src/utils/cron-examples.ts`
- Create: `src/composables/use-cron.ts`
- Test: `test/composables/use-cron.spec.ts`

**Interfaces:**
- Consumes: `parseCron`, `nextRuns`, `formatRun`, `describeCron`, `buildBreakdown` (Tasks 1–3); `formatRelative(targetMs, nowMs)` from `src/utils/timestamp.ts`.
- Produces:

```ts
// src/types/cron.ts
export interface CronExample { id: string; label: string; expression: string }
export interface CronRunRow { ms: number; label: string; relative: string | null }

// src/utils/cron-examples.ts
export const cronExamples: CronExample[]   // ~8; must include a macro, a weekday range, a step, and `0 0 1 * 1`

// src/composables/use-cron.ts
export function useCron(): {
  input: Ref<string>
  zone: Ref<CronZone>
  hasInput: ComputedRef<boolean>
  isValid: ComputedRef<boolean>
  expressionError: ComputedRef<string | null>
  breakdown: ComputedRef<CronBreakdownRow[]>
  summary: ComputedRef<string | null>
  dayRuleNote: ComputedRef<string | null>
  runs: ComputedRef<CronRunRow[]>
  runsNotice: ComputedRef<string | null>
  copyStatus: Ref<string | null>
  error: Ref<string | null>          // clipboard errors only
  copySummary: () => Promise<void>
  applyExample: (expression: string) => void
  clearAll: () => void
}
```

- [ ] **Step 1: Write the failing tests** (reuse the `withLifecycle` and `stubClipboard` helpers from `test/composables/use-uuid-generator.spec.ts`; `vi.useFakeTimers()` + `vi.setSystemTime(Date.UTC(2026, 11, 8, 12, 0))`)

- empty input → `hasInput` false, `breakdown` `[]`, `summary` null, `runs` `[]`.
- `input = '0 9 * * *'`, zone `'utc'` → `summary` `'At 09:00 every day.'`, 10 runs, `runs[0].label` `'Wed 2026-12-09 09:00'`, `runs[0].relative` `'in 21 hours'`, `runs[1].relative` null.
- zone defaults to `'local'`; switching to `'utc'` recomputes runs.
- "now" is captured on change: set input, advance system time 2 days without changing input → `runs[0]` unchanged; then change zone → runs start after the new now.
- `0 0 30 2 *` → `runs` `[]`, `runsNotice` `'This expression never runs.'`; `0 0 29 2 *` → `runsNotice` `'Only 1 run found in the next 5 years.'` (plural `runs` when > 1).
- `* *` → `expressionError` set, `breakdown` `[]`, `summary` null; `0 25 * * *` → `isValid` false, `expressionError` null, `summary` null, `runs` `[]`.
- `copySummary` writes the summary; `copyStatus` `'Description copied.'`, cleared after 2000 ms; clipboard rejection → `error` `'Could not copy to the clipboard.'`; unmount clears the pending timer.
- `applyExample('@hourly')` sets `input`; `clearAll` empties input and statuses.

- [ ] **Step 2: Run** `npx vitest run test/composables/use-cron.spec.ts` — expected FAIL.

- [ ] **Step 3: Implement.** Hold `nowMs` in a ref updated by `watch([input, zone], …, { flush: 'sync', immediate: true })` so the computeds never see a stale "now". Copy lifecycle follows `use-uuid-generator.ts` (action id, disposed flag, `onUnmounted` cleanup).

- [ ] **Step 4: Run** `npx vitest run test/composables/use-cron.spec.ts` — expected PASS.

- [ ] **Step 5: Stage**

```bash
git add src/types/cron.ts src/utils/cron-examples.ts src/composables/use-cron.ts test/composables/use-cron.spec.ts
```

- [ ] **Step 6: Commit**

```bash
git commit -m "VETALL-XXXX - Add cron explainer composable and examples"```

---

### Task 5: View, registry, route, docs

**Files:**
- Create: `src/views/CronView.vue`
- Modify: `src/tools/registry.ts`, `src/router/index.ts`, `README.md`, `docs/technical-reference.md`
- Test: `test/components/CronView.spec.ts`, `test/tools/registry.spec.ts`, `test/router/index.spec.ts`

**Interfaces:**
- Consumes: `useCron()` (Task 4), `cronExamples` (Task 4), `ToolHeader`, `useTheme`.
- Produces: route `{ path: '/cron-explainer', name: 'cron-explainer', component: () => import('../views/CronView.vue') }`; registry entry `{ id: 'cron-explainer', name: 'Cron Explainer', status: 'active', tags: ['cron', 'schedule', 'time'], description: 'Explain cron expressions in plain English and preview the next run times in local time or UTC.' }` (icon is the builder's choice).

- [ ] **Step 1: Write the failing tests**

`test/components/CronView.spec.ts` (mount with `ToolHeader` stubbed, fake timers, fixed system time):
- starts with an empty input labelled `Cron expression` and the text `Enter a cron expression to see what it means and when it runs.`; no `[data-testid="cron-runs"]`.
- typing `*/15 9-17 * * 1-5` shows the summary in `[data-testid="cron-summary"]` and 5 rows in `[data-testid="cron-breakdown"] tr` (excluding header).
- typing `99 25 * * *` marks two rows with `data-invalid="true"`, each showing its own message; no summary, no runs.
- typing `* *` shows the field-count message under the input.
- `0 0 1 * 1` shows `[data-testid="cron-day-note"]`.
- clicking the example chip whose text is the `@hourly` example's label fills the input with `@hourly`.
- the `UTC` toggle button has `aria-pressed="true"` after click and the run labels change accordingly.
- the copy button labelled `Copy description` writes to the clipboard and a `role="status"` region shows `Description copied.`

`test/tools/registry.spec.ts`: `findTool('cron-explainer')` matches `{ name: 'Cron Explainer', status: 'active', tags: ['cron', 'schedule', 'time'] }`.
`test/router/index.spec.ts`: add `'cron-explainer'` to the expected route list.

- [ ] **Step 2: Run** `npx vitest run test/components/CronView.spec.ts test/tools test/router` — expected FAIL.

- [ ] **Step 3: Implement the view and integration.** Layout, card, input, toggle and ghost-button classes mirror `src/views/TimestampView.vue`: left card "Expression" (input, error, summary + copy, day note, breakdown table, example chips); right card "Next runs" with `Local | UTC` toggle (`aria-pressed`). No algorithms in the template. Add the README tool section and file-tree lines, and a technical-reference section mirroring the UUID Generator's (tools table row, utils, composable, the day-rule and DST behaviour).

- [ ] **Step 4: Run the full suite and build**

Run: `npm test` — expected: all tests pass.
Run: `npm run build` — expected: exit 0, no type errors.

- [ ] **Step 5: Stage**

```bash
git add src/views/CronView.vue src/tools/registry.ts src/router/index.ts README.md docs/technical-reference.md test/components/CronView.spec.ts test/tools/registry.spec.ts test/router/index.spec.ts
```

- [ ] **Step 6: Commit**

```bash
git commit -m "VETALL-XXXX - Add Cron Explainer view and register the tool"```

---

After Task 5: run the code reviewer on the whole branch and report its findings.
