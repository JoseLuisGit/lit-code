# Cron Expression Explainer

## Intent

Add a tool to lit-code that takes a cron expression and, live as the user types, explains it in plain English and lists when it will run next. The goal is to stop reaching for external sites to sanity-check a schedule before putting it in a crontab, a GitHub Actions workflow, or a Kubernetes CronJob. The value of the tool is the quality of the explanation, especially for the cases people usually get wrong.

## Goals

- Parse standard 5-field cron (minute, hour, day of month, month, day of week).
- Explain the whole expression in one English sentence, plus a per-field breakdown.
- Point at the exact field when the expression is invalid, with a specific message.
- List the next 10 run times in local time or UTC.
- Run entirely in the browser with no new dependencies.

## Non-goals

- Seconds field, Quartz/Spring syntax (`?`, `L`, `W`, `#`), AWS EventBridge's 6-field format, or a dialect selector. These can be added later on top of the same parser.
- A visual expression builder.
- Persisting expressions or history between sessions.
- Time zones other than the browser's local zone and UTC.

## Anti-goals

- Freezing the page or looping forever on expressions that rarely or never match.
- An explanation that is technically generated but misleading, especially for the day-of-month/day-of-week rule described below.
- A bare "invalid expression" message with no indication of what is wrong.

## Approaches considered

| Approach | Trade-off | Decision |
|---|---|---|
| **A. Hand-written 5-field parser, describer, and next-run calculator** | More in-house code (~300 lines of utils), but no dependencies, full control over wording, and fully unit-testable. Matches how the other tools were built. | **Chosen** |
| B. `cronstrue` + `cron-parser` libraries | Fastest to build, battle-tested, but breaks the project's zero-runtime-dependency pattern, adds bundle weight, and gives no control over the explanation wording. | Rejected |
| C. Hand-written multi-dialect parser (Unix + Quartz) | Covers Java schedulers too, but doubles edge cases and needs a dialect selector. Speculative scope; the user does not use Quartz. | Rejected; can be layered on A later |

## Supported syntax

- Exactly 5 whitespace-separated fields after trimming. Leading/trailing and repeated whitespace is tolerated.
- Per field: `*`, single values, ranges `a-b`, lists `a,b,c`, steps `*/n`, `a-b/n`, and `a/n` (meaning `a` to the field maximum, step `n`).
- Field ranges: minute 0–59, hour 0–23, day of month 1–31, month 1–12, day of week 0–7 (both 0 and 7 are Sunday).
- Case-insensitive names: months `JAN`–`DEC` and weekdays `SUN`–`SAT`, usable in single values and ranges.
- Macros: `@yearly`/`@annually`, `@monthly`, `@weekly`, `@daily`/`@midnight`, `@hourly`. These expand to their 5-field equivalent. `@reboot` is rejected with a message explaining that it has no schedule.
- Weekday ranges ending on Sunday: when the name `SUN` is the **end** of a range it resolves to 7, so `FRI-SUN` and `SAT-SUN` work (`5-7`, `6-7`). A numeric reversed range such as `5-0` is still rejected, with a hint to use `5-7`. *(Designer's call.)*
- Rejected with field-specific errors: values out of range, reversed ranges (`17-9`), step 0 or a step that is not a number, empty list items, unknown names, and the wrong number of fields.
- Each field is parsed independently. The parse result carries one entry per field (raw text, plus either its parsed set and meaning, or its error), so **all** invalid fields are reported at once and valid fields keep their meaning in the breakdown. A wrong field count is a single expression-level error with no per-field entries. *(Designer's call.)*

## Matching semantics

Standard Vixie cron behaviour:

- A time matches when minute, hour, and month match, **and** the day matches.
- Day rule (Vixie's `DOM_STAR`/`DOW_STAR` logic): a day field is "starred" when its text starts with `*` (so `*` and `*/2` are both starred). If **either** day field is starred, the day matches when **both** sets match (AND). If **neither** is starred, the day matches when **either** matches (OR). Consequence: `0 0 */2 * 1` runs only on Mondays that fall on an odd-numbered day of the month; the `*/2` is not ignored. *(Builder-check correction: an earlier draft said a starred field is ignored, which contradicts Vixie.)*
- When the OR rule applies, the UI shows a visible note explaining it (e.g. "Runs on the 1st of the month **or** on Mondays, not only when both coincide."). When the AND rule applies with a starred step such as `*/2`, the summary must make the combination explicit (e.g. "on odd days of the month that are Mondays").

## Explanation

- One sentence summary, e.g. `*/15 9-17 * * 1-5` → "Every 15 minutes, between 09:00 and 17:59, Monday through Friday."
- Per-field breakdown table: field name, raw value, and meaning (e.g. `hour · 9-17 · 09 through 17`).
- Common shapes should read naturally rather than mechanically: "At 00:00 every day", "At minute 0 past every hour", "At 09:30 on Monday", "Every 5 minutes". Times are 24-hour `HH:mm`.
- The exact wording rules are left to the builder, provided the examples above and the either-or note come out as stated.

## Next runs

- Show the next 10 run times strictly after "now". "Now" is captured when the expression changes or the time zone toggle changes. There is no live ticking clock, and the list does not recompute by itself.
- Local/UTC toggle (default: Local). The schedule is evaluated in the selected zone: in UTC mode, `0 9 * * *` means 09:00 UTC. Each row shows weekday and `YYYY-MM-DD HH:mm`, and the first row also shows a relative distance ("in 3 hours"). Reuse `formatRelative` from `src/utils/timestamp.ts` unchanged; it returns a single rounded unit, so the mockup's two-unit text is illustrative only. *(Designer's call.)*
- Algorithm: walk candidates field by field (month → day → hour → minute) and jump to the next allowed value instead of iterating minute by minute.
- Search horizon: stop after 5 years past "now". If fewer than 10 runs are found (e.g. `0 0 30 2 *`), show what was found plus a message; if none, show "This expression never runs".
- Local time DST: evaluate using local wall-clock fields via `Date` setters. A wall-clock time skipped by a DST jump does not run, and a repeated hour runs once. Document this in a short UI hint only if it is cheap; otherwise leave it to the technical reference.

## UI

Follows the Timestamp Converter layout and theme conventions (`ToolHeader`, `useTheme`, card classes, toggle styles). Two cards side by side on large screens, stacked on mobile.

```
┌─ Expression ─────────────────────┐ ┌─ Next runs ─── [Local|UTC] ┐
│ [ */15 9-17 * * 1-5            ] │ │ Mon 2026-12-14 09:00       │
│ "Every 15 minutes, between 09:00 │ │ Mon 2026-12-14 09:15       │
│  and 17:59, Monday through       │ │ … (10 rows)                │
│  Friday."               [Copy]   │ │ in 6 days                  │
│ minute  */15  every 15th minute  │ └────────────────────────────┘
│ hour    9-17  09 through 17      │
│ …                                │
│ Examples: [@daily] [weekdays 9am] [every 5 min] [1st of month] … │
└──────────────────────────────────┘
```

- Monospace input, starting empty with a placeholder; empty input shows short instructions instead of results.
- Live evaluation on every input change (no explain button).
- On error: no summary and no next runs; the breakdown still lists all five fields, every failing row is highlighted with its own message naming the field and the reason, and valid rows keep their meaning (e.g. "hour: 25 is out of range (0–23)"). Errors about the field count are shown under the input.
- Copy button for the summary sentence, with the same "copied" feedback pattern as other tools (2 seconds) and a visible error if the clipboard fails.
- Example chips fill the input when clicked. Examples live in `src/utils/cron-examples.ts`, alongside the existing `regex-examples.ts`/`jwt-examples.ts`. The builder chooses about 8 examples, including at least one macro, one weekday range, one step, and one that triggers the either-or note.
- UI text in English. Accessible labels on the input, toggle, chips, and copy button. A status region announces copy confirmation.

## Architecture

- `src/types/cron.ts`: interfaces for parsed fields, parse result (success / error with field), breakdown rows, and next-run results.
- `src/utils/cron.ts`: pure functions `parseCron`, `describeCron`, and `nextRuns(parsed, fromMs, count, zone)`. No Vue imports.
- `src/utils/cron-examples.ts`: example list.
- `src/composables/use-cron.ts`: input, zone toggle, derived parse/description/runs, copy state with timer cleanup on unmount.
- `src/views/CronView.vue`: `<script setup>`, wiring only, no algorithms in the template.
- Integration: `cron-explainer` entry in `src/tools/registry.ts` (name "Cron Explainer", tags such as `cron`, `schedule`, `time`), lazy route `/cron-explainer` in `src/router/index.ts`, and short sections in `README.md` and `docs/technical-reference.md`.

## Testing and acceptance

- Unit tests for `parseCron` (every syntax form, names, macros, each error class), `describeCron` (the example sentences above, either-or note), and `nextRuns` (fixed `fromMs`, UTC mode for determinism, month/year rollover, leap day `0 0 29 2 *`, never-matching expressions, the OR rule, the AND rule with `*/2`, Sunday as both 0 and 7, `FRI-SUN`), and multiple invalid fields reported together.
- Composable tests: live updates, zone toggle, copy success and failure, timer cleanup.
- View test: empty state, error highlighting, example chip fills input; registry and router tests updated.
- All tests use the `// given`, `// when`, `// then` structure. `npm test` and `npm run build` pass before declaring the work done.

## Left to the builder

- Exact English phrasing beyond the stated examples.
- Internal representation of parsed fields (sets, sorted arrays, bitmasks).
- Exact list of example chips (within the constraints above) and the registry icon.
