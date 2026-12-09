import type {
  CronField,
  CronFieldItem,
  CronFieldName,
  CronFieldOk,
  CronParseResult,
  CronRunsResult,
  CronSchedule,
  CronZone,
} from '../types/cron'

export const CRON_FIELD_LABELS: Record<CronFieldName, string> = {
  minute: 'minute',
  hour: 'hour',
  dayOfMonth: 'day of month',
  month: 'month',
  dayOfWeek: 'day of week',
}

interface CronFieldSpec {
  name: CronFieldName
  min: number
  max: number
}

const FIELD_SPECS: CronFieldSpec[] = [
  { name: 'minute', min: 0, max: 59 },
  { name: 'hour', min: 0, max: 23 },
  { name: 'dayOfMonth', min: 1, max: 31 },
  { name: 'month', min: 1, max: 12 },
  { name: 'dayOfWeek', min: 0, max: 7 },
]

/** Standard 5-field expansions. `@reboot` is handled separately: it has no schedule. */
const MACROS: Record<string, string | undefined> = {
  '@yearly': '0 0 1 1 *',
  '@annually': '0 0 1 1 *',
  '@monthly': '0 0 1 * *',
  '@weekly': '0 0 * * 0',
  '@daily': '0 0 * * *',
  '@midnight': '0 0 * * *',
  '@hourly': '0 * * * *',
}

const MONTH_VALUES: Record<string, number | undefined> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
}

const DAY_VALUES: Record<string, number | undefined> = {
  sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6,
}

const NUMERIC_RE = /^\d+$/

// --- Value and item parsing --------------------------------------------------

type ResolveResult = { ok: true; value: number } | { ok: false; error: string }

/**
 * Resolves one numeric value or month/weekday name. Names are only valid in
 * their own field; `SUN` resolves to 7 at the end of a day-of-week range so
 * `FRI-SUN` and `SAT-SUN` wrap to Sunday, and to 0 everywhere else.
 */
function resolveValue(text: string, spec: CronFieldSpec, isRangeEnd = false): ResolveResult {
  const label = CRON_FIELD_LABELS[spec.name]
  if (NUMERIC_RE.test(text)) {
    const numeric = Number(text)
    if (numeric < spec.min || numeric > spec.max) {
      return { ok: false, error: `${label}: ${text} is out of range (${spec.min}–${spec.max}).` }
    }
    return { ok: true, value: numeric }
  }
  const lower = text.toLowerCase()
  if (spec.name === 'month') {
    const monthValue = MONTH_VALUES[lower]
    if (typeof monthValue === 'number') return { ok: true, value: monthValue }
  }
  if (spec.name === 'dayOfWeek') {
    const dayValue = DAY_VALUES[lower]
    if (typeof dayValue === 'number') {
      return { ok: true, value: lower === 'sun' && isRangeEnd ? 7 : dayValue }
    }
  }
  return { ok: false, error: `${label}: "${text}" is not a valid value.` }
}

type ParseItemResult = { ok: true; value: CronFieldItem } | { ok: false; error: string }

/** Parses one comma-separated item: `*`, a value, a range `a-b`, or a stepped form: star with step, range with step, or `a/n`. */
function parseItem(part: string, spec: CronFieldSpec): ParseItemResult {
  const label = CRON_FIELD_LABELS[spec.name]
  let base = part
  let step = 1
  const slashIndex = part.indexOf('/')
  if (slashIndex !== -1) {
    base = part.slice(0, slashIndex)
    const stepText = part.slice(slashIndex + 1)
    if (!NUMERIC_RE.test(stepText) || Number(stepText) < 1) {
      return { ok: false, error: `${label}: step "${stepText}" must be a whole number of at least 1.` }
    }
    step = Number(stepText)
  }

  if (base === '*') {
    return { ok: true, value: { start: spec.min, end: spec.max, step, isWildcard: true } }
  }

  const dashIndex = base.indexOf('-')
  if (dashIndex === -1) {
    const resolved = resolveValue(base, spec)
    if (!resolved.ok) return resolved
    // `a/n` means "a to the field maximum, step n"; a bare value is a single point.
    return {
      ok: true,
      value: {
        start: resolved.value,
        end: slashIndex !== -1 ? spec.max : resolved.value,
        step,
        isWildcard: false,
      },
    }
  }

  const startText = base.slice(0, dashIndex)
  const endText = base.slice(dashIndex + 1)
  const start = resolveValue(startText, spec)
  if (!start.ok) return start
  const end = resolveValue(endText, spec, true)
  if (!end.ok) return end
  if (start.value > end.value) {
    if (spec.name === 'dayOfWeek') {
      return {
        ok: false,
        error: `${label}: range ${startText}-${endText} is reversed; use 5-7 to wrap to Sunday.`,
      }
    }
    return {
      ok: false,
      error: `${label}: range ${startText}-${endText} is reversed; the start must not be greater than the end.`,
    }
  }
  return { ok: true, value: { start: start.value, end: end.value, step, isWildcard: false } }
}

// --- Field parsing ------------------------------------------------------------

function parseField(raw: string, spec: CronFieldSpec): CronField {
  const label = CRON_FIELD_LABELS[spec.name]
  const items: CronFieldItem[] = []
  for (const part of raw.split(',')) {
    if (part === '') {
      return { ok: false, name: spec.name, raw, error: `${label}: empty item in list "${raw}".` }
    }
    const item = parseItem(part, spec)
    if (!item.ok) return { ok: false, name: spec.name, raw, error: item.error }
    items.push(item.value)
  }

  const values = new Set<number>()
  for (const item of items) {
    for (let value = item.start; value <= item.end; value += item.step) {
      // Day of week folds Sunday expressed as 7 into 0.
      values.add(spec.name === 'dayOfWeek' && value === 7 ? 0 : value)
    }
  }
  return {
    ok: true,
    name: spec.name,
    raw,
    items,
    values: [...values].sort((a, b) => a - b),
  }
}

function buildSchedule(fields: CronFieldOk[]): CronSchedule {
  return {
    minute: fields[0].values,
    hour: fields[1].values,
    dayOfMonth: fields[2].values,
    month: fields[3].values,
    dayOfWeek: fields[4].values,
    isDayOfMonthStarred: fields[2].raw.startsWith('*'),
    isDayOfWeekStarred: fields[4].raw.startsWith('*'),
  }
}

function parseFields(tokens: string[]): CronParseResult {
  const fields = FIELD_SPECS.map((spec, index) => parseField(tokens[index], spec))
  const okFields: CronFieldOk[] = []
  for (const field of fields) {
    if (!field.ok) return { ok: false, error: null, fields }
    okFields.push(field)
  }
  return { ok: true, macro: null, fields: okFields, schedule: buildSchedule(okFields) }
}

// --- Macro handling -------------------------------------------------------------

function parseMacro(trimmed: string, tokenCount: number): CronParseResult {
  if (tokenCount > 1) {
    return { ok: false, error: `Unknown macro "${trimmed}".`, fields: [] }
  }
  const macro = trimmed.toLowerCase()
  if (macro === '@reboot') {
    return { ok: false, error: '@reboot runs once at startup and has no schedule to explain.', fields: [] }
  }
  const expansion = MACROS[macro]
  if (typeof expansion !== 'string') {
    return { ok: false, error: `Unknown macro "${trimmed}".`, fields: [] }
  }
  const result = parseFields(expansion.split(' '))
  // Macro expansions are canonical, so the failure branch is unreachable.
  if (!result.ok) return result
  return { ...result, macro }
}

// --- Public parser ----------------------------------------------------------------

/**
 * Parses a standard 5-field cron expression (plus `@macro` aliases). Each
 * field is parsed independently so all invalid fields are reported at once;
 * a wrong field count or unknown macro is a single expression-level error.
 */
export function parseCron(input: string): CronParseResult {
  const trimmed = input.trim()
  const tokens = trimmed.split(/\s+/)

  if (trimmed.startsWith('@')) {
    return parseMacro(trimmed, tokens.length)
  }

  if (tokens.length !== 5) {
    return {
      ok: false,
      error: `Expected 5 fields (minute hour day-of-month month day-of-week), got ${tokens.length}.`,
      fields: [],
    }
  }

  return parseFields(tokens)
}

// --- Zone accessors -------------------------------------------------------------

interface CronZoneView {
  year(d: Date): number
  /** 0-based month, like `getMonth`. */
  month(d: Date): number
  dayOfMonth(d: Date): number
  weekday(d: Date): number
  hour(d: Date): number
  minute(d: Date): number
  /** Sets year/month/day in one call so day overflow resolves in one step. */
  setMonthAndDay(d: Date, year: number, month: number, dayOfMonth: number): void
  setTime(d: Date, hour: number, minute: number): void
}

const UTC_VIEW: CronZoneView = {
  year: d => d.getUTCFullYear(),
  month: d => d.getUTCMonth(),
  dayOfMonth: d => d.getUTCDate(),
  weekday: d => d.getUTCDay(),
  hour: d => d.getUTCHours(),
  minute: d => d.getUTCMinutes(),
  setMonthAndDay: (d, year, month, dayOfMonth) => d.setUTCFullYear(year, month, dayOfMonth),
  setTime: (d, hour, minute) => d.setUTCHours(hour, minute, 0, 0),
}

const LOCAL_VIEW: CronZoneView = {
  year: d => d.getFullYear(),
  month: d => d.getMonth(),
  dayOfMonth: d => d.getDate(),
  weekday: d => d.getDay(),
  hour: d => d.getHours(),
  minute: d => d.getMinutes(),
  setMonthAndDay: (d, year, month, dayOfMonth) => d.setFullYear(year, month, dayOfMonth),
  setTime: (d, hour, minute) => d.setHours(hour, minute, 0, 0),
}

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/**
 * Wall-clock identity of an instant: the same key for two instants that show
 * the same local (or UTC) date and time. Used to publish a repeated wall time
 * once when a fall-back DST jump moves the clock back.
 */
function wallKeyOf(d: Date, view: CronZoneView): number {
  return (
    view.year(d) * 1e8 +
    (view.month(d) + 1) * 1e6 +
    view.dayOfMonth(d) * 1e4 +
    view.hour(d) * 100 +
    view.minute(d)
  )
}

function horizonOf(fromMs: number, zone: CronZone): number {
  const d = new Date(fromMs)
  if (zone === 'utc') d.setUTCFullYear(d.getUTCFullYear() + 5)
  else d.setFullYear(d.getFullYear() + 5)
  return d.getTime()
}

/**
 * Vixie's day rule: a day field is "starred" when its text starts with `*`.
 * If either day field is starred, both sets must match (AND); if neither is
 * starred, either may match (OR).
 */
function dayMatches(schedule: CronSchedule, d: Date, view: CronZoneView): boolean {
  const domOk = schedule.dayOfMonth.includes(view.dayOfMonth(d))
  const dowOk = schedule.dayOfWeek.includes(view.weekday(d))
  return schedule.isDayOfMonthStarred || schedule.isDayOfWeekStarred
    ? domOk && dowOk
    : domOk || dowOk
}

// --- Next runs -------------------------------------------------------------------

/**
 * Lists the next `count` run times strictly after `fromMs`, jumping field by
 * field (month → day → hour → minute) instead of iterating minute by minute.
 * Stops after 5 years; in local mode the schedule is evaluated against local
 * wall-clock time, so a time removed by a DST jump does not run and a repeated
 * wall time runs once.
 */
export function nextRuns(
  schedule: CronSchedule,
  fromMs: number,
  count: number,
  zone: CronZone,
): CronRunsResult {
  const view = zone === 'utc' ? UTC_VIEW : LOCAL_VIEW
  const horizon = horizonOf(fromMs, zone)
  const runs: number[] = []
  // Start at the first whole minute strictly after "now".
  let t = new Date(Math.floor(fromMs / 60_000) * 60_000 + 60_000)
  let lastWall = -Infinity

  while (runs.length < count && t.getTime() < horizon) {
    if (!schedule.month.includes(view.month(t) + 1)) {
      // Jump to the 1st of the next month at 00:00 (month 12 overflows to January).
      view.setMonthAndDay(t, view.year(t), view.month(t) + 1, 1)
      view.setTime(t, 0, 0)
      continue
    }
    if (!dayMatches(schedule, t, view)) {
      // Jump to the next day at 00:00 (day overflow resolves into the next month).
      view.setMonthAndDay(t, view.year(t), view.month(t), view.dayOfMonth(t) + 1)
      view.setTime(t, 0, 0)
      continue
    }
    const hour = view.hour(t)
    if (!schedule.hour.includes(hour)) {
      const nextHour = schedule.hour.find(h => h > hour)
      if (nextHour !== undefined) {
        view.setTime(t, nextHour, 0)
      } else {
        view.setMonthAndDay(t, view.year(t), view.month(t), view.dayOfMonth(t) + 1)
        view.setTime(t, 0, 0)
      }
      continue
    }
    const minute = view.minute(t)
    if (!schedule.minute.includes(minute)) {
      const nextMinute = schedule.minute.find(m => m > minute)
      if (nextMinute !== undefined) {
        view.setTime(t, hour, nextMinute)
      } else {
        // Hour 23 overflows into the next day.
        view.setTime(t, hour + 1, 0)
      }
      continue
    }
    const key = wallKeyOf(t, view)
    if (key > lastWall) {
      runs.push(t.getTime())
      lastWall = key
    }
    t = new Date(t.getTime() + 60_000)
  }

  return { runs, isExhausted: runs.length < count }
}

/** Formats one run instant as "Mon 2026-12-14 09:00" in the given zone. */
export function formatRun(ms: number, zone: CronZone): string {
  const view = zone === 'utc' ? UTC_VIEW : LOCAL_VIEW
  const d = new Date(ms)
  const pad = (n: number): string => String(n).padStart(2, '0')
  return (
    `${WEEKDAY_LABELS[view.weekday(d)]} ` +
    `${String(view.year(d)).padStart(4, '0')}-${pad(view.month(d) + 1)}-${pad(view.dayOfMonth(d))} ` +
    `${pad(view.hour(d))}:${pad(view.minute(d))}`
  )
}