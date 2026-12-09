import type {
  CronBreakdownRow,
  CronDescription,
  CronField,
  CronFieldItem,
  CronFieldName,
  CronFieldOk,
  CronParseResult,
  CronParseSuccess,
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
  const [minute, hour, dom, month, dow] = fields as [
    CronFieldOk, CronFieldOk, CronFieldOk, CronFieldOk, CronFieldOk,
  ]
  return {
    minute: minute.values,
    hour: hour.values,
    dayOfMonth: dom.values,
    month: month.values,
    dayOfWeek: dow.values,
    isDayOfMonthStarred: dom.raw.startsWith('*'),
    isDayOfWeekStarred: dow.raw.startsWith('*'),
  }
}

function parseFields(tokens: string[]): CronParseResult {
  const fields = FIELD_SPECS.map((spec, index) => parseField(tokens[index] ?? '', spec))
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
  const tokens = trimmed === '' ? [] : trimmed.split(/\s+/)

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
    const before = t.getTime()
    const hour = view.hour(t)
    const minute = view.minute(t)
    if (!schedule.month.includes(view.month(t) + 1)) {
      // Jump to the 1st of the next month at 00:00 (month 12 overflows to January).
      view.setMonthAndDay(t, view.year(t), view.month(t) + 1, 1)
      view.setTime(t, 0, 0)
    } else if (!dayMatches(schedule, t, view)) {
      // Jump to the next day at 00:00 (day overflow resolves into the next month).
      view.setMonthAndDay(t, view.year(t), view.month(t), view.dayOfMonth(t) + 1)
      view.setTime(t, 0, 0)
    } else if (!schedule.hour.includes(hour)) {
      const nextHour = schedule.hour.find(h => h > hour)
      if (nextHour !== undefined) {
        view.setTime(t, nextHour, 0)
      } else {
        view.setMonthAndDay(t, view.year(t), view.month(t), view.dayOfMonth(t) + 1)
        view.setTime(t, 0, 0)
      }
    } else if (!schedule.minute.includes(minute)) {
      const nextMinute = schedule.minute.find(m => m > minute)
      // Hour 23 overflows into the next day.
      if (nextMinute !== undefined) view.setTime(t, hour, nextMinute)
      else view.setTime(t, hour + 1, 0)
    } else {
      const key = wallKeyOf(t, view)
      if (key > lastWall) {
        runs.push(t.getTime())
        lastWall = key
      }
      t = new Date(before + 60_000)
    }
    // A local setter resolves a repeated (fall-back) wall time to its earlier
    // occurrence, which can move `t` backwards; always make forward progress.
    if (t.getTime() <= before) t = new Date(before + 60_000)
  }

  return { runs, isExhausted: runs.length < count }
}

/** Formats one run instant as "Mon 2026-12-14 09:00" in the given zone. */
export function formatRun(ms: number, zone: CronZone): string {
  const view = zone === 'utc' ? UTC_VIEW : LOCAL_VIEW
  const d = new Date(ms)
  const pad = (n: number): string => String(n).padStart(2, '0')
  return (
    `${WEEKDAY_LABELS[view.weekday(d)] ?? ''} ` +
    `${String(view.year(d)).padStart(4, '0')}-${pad(view.month(d) + 1)}-${pad(view.dayOfMonth(d))} ` +
    `${pad(view.hour(d))}:${pad(view.minute(d))}`
  )
}

// --- English description ---------------------------------------------------------

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

const DAY_NAMES = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday',
]

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function ordinal(n: number): string {
  const last = n % 10
  const lastTwo = n % 100
  if (last === 1 && lastTwo !== 11) return `${n}st`
  if (last === 2 && lastTwo !== 12) return `${n}nd`
  if (last === 3 && lastTwo !== 13) return `${n}rd`
  return `${n}th`
}

function joinList(items: string[]): string {
  if (items.length === 1) return items[0] ?? ''
  if (items.length === 2) return `${items[0]} and ${items[1]}`
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
}

/** Day name of a day-of-week value; 7 folds to Sunday. */
function dayName(value: number): string {
  return DAY_NAMES[value === 7 ? 0 : value] ?? ''
}

/**
 * One field's plain-English meaning, built from `items` (not `values`) so
 * ranges and steps read as typed.
 */
export function describeField(field: CronFieldOk): string {
  const { name, items, values } = field

  switch (name) {
    case 'minute': {
      if (values.length === 60) return 'every minute'
      if (items.length === 1) {
        const item = items[0]!
        const fullSpan = item.start === 0 && item.end === 59
        if (item.step > 1) {
          return fullSpan
            ? `every ${item.step} minutes`
            : `every ${item.step} minutes from :${pad2(item.start)} to :${pad2(item.end)}`
        }
        if (item.start === item.end) return `at minute ${item.start}`
        return fullSpan ? 'every minute' : `every minute from :${pad2(item.start)} to :${pad2(item.end)}`
      }
      return `at minutes ${values.join(', ')}`
    }
    case 'hour': {
      if (values.length === 24) return 'every hour'
      if (items.length === 1) {
        const item = items[0]!
        const fullSpan = item.start === 0 && item.end === 23
        if (item.step > 1) {
          return fullSpan
            ? `every ${ordinal(item.step)} hour`
            : `every ${ordinal(item.step)} hour between ${pad2(item.start)}:00 and ${pad2(item.end)}:59`
        }
        if (item.start === item.end) return `at ${pad2(item.start)}:00`
        return `${pad2(item.start)} through ${pad2(item.end)}`
      }
      return `at ${joinList(values.map(v => `${pad2(v)}:00`))}`
    }
    case 'dayOfMonth': {
      if (values.length === 31) return 'every day'
      if (items.length === 1) {
        const item = items[0]!
        if (item.step > 1) {
          return item.start === 1 && item.end === 31
            ? `every ${ordinal(item.step)} day`
            : `days ${joinList(values.map(String))}`
        }
        if (item.start === item.end) return `day ${item.start}`
        return `days ${item.start} through ${item.end}`
      }
      return `days ${joinList(values.map(String))}`
    }
    case 'month': {
      if (values.length === 12) return 'every month'
      const first = items[0]
      if (items.length === 1 && first && first.step === 1 && first.start < first.end) {
        return `${MONTH_NAMES[first.start - 1] ?? ''} through ${MONTH_NAMES[first.end - 1] ?? ''}`
      }
      return values.map(v => MONTH_NAMES[v - 1] ?? '').join(', ')
    }
    case 'dayOfWeek': {
      if (values.length === 7) return 'every day'
      if (items.length === 1) {
        const item = items[0]!
        if (item.step > 1) return joinList(values.map(v => `${dayName(v)}s`))
        if (item.start === item.end) return dayName(item.start)
        return `${dayName(item.start)} through ${dayName(item.end)}`
      }
      return joinList(values.map(v => `${dayName(v)}s`))
    }
  }
}

/** Hour phrase used after a minute restriction, e.g. "between 09:00 and 17:59". */
function hourClause(hour: CronFieldOk): string {
  if (hour.items.length === 1) {
    const item = hour.items[0]!
    if (item.step === 1) {
      return `between ${pad2(item.start)}:00 and ${pad2(item.end)}:59`
    }
    if (item.start === 0 && item.end === 23) {
      return `past every ${ordinal(item.step)} hour`
    }
  }
  return `at ${joinList(hour.values.map(v => `${pad2(v)}:00`))}`
}

/** Day-of-month phrase without the leading "on", e.g. "every 2nd day of the month". */
function domPhrase(dom: CronFieldOk): string {
  if (dom.items.length === 1) {
    const item = dom.items[0]!
    const fullSpan = item.start === 1 && item.end === 31
    if (item.step > 1 && fullSpan) return `every ${ordinal(item.step)} day of the month`
    if (item.step === 1 && item.start === item.end) return `day ${item.start} of the month`
    if (item.step === 1) return `days ${item.start} through ${item.end} of the month`
  }
  return `days ${joinList(dom.values.map(String))} of the month`
}

/** Day-of-week phrase without articles, e.g. "Monday through Friday". */
function dayNamePhrase(dow: CronFieldOk): string {
  if (dow.items.length === 1) {
    const item = dow.items[0]!
    if (item.step === 1 && item.start === item.end) return dayName(item.start)
    if (item.step === 1) return `${dayName(item.start)} through ${dayName(item.end)}`
  }
  return joinList(dow.values.map(v => `${dayName(v)}s`))
}

/**
 * Builds the one-sentence explanation of a parsed expression. Times are
 * 24-hour HH:mm; the Vixie day rule (AND when either day field is starred,
 * OR otherwise) decides how the two day fields are combined.
 */
export function describeCron(result: CronParseSuccess): CronDescription {
  // A successful parse always carries exactly five ok fields, in order.
  const [minute, hour, dom, month, dow] = result.fields as [
    CronFieldOk, CronFieldOk, CronFieldOk, CronFieldOk, CronFieldOk,
  ]

  const minuteSingle = minute.values.length === 1
  const minuteFull = minute.values.length === 60
  const hourSingle = hour.values.length === 1
  const hourFull = hour.values.length === 24
  const domAlways = dom.values.length === 31
  const dowAlways = dow.values.length === 7
  const monthFull = month.values.length === 12
  const exactTime = minuteSingle && hourSingle

  // Time phrase.
  let timePhrase: string
  if (exactTime) {
    timePhrase = `At ${pad2(hour.values[0]!)}:${pad2(minute.values[0]!)}`
  } else if (minuteSingle) {
    timePhrase = `At minute ${minute.values[0]} ${hourFull ? 'past every hour' : hourClause(hour)}`
  } else if (minuteFull) {
    timePhrase = hourFull ? 'Every minute' : `Every minute, ${hourClause(hour)}`
  } else if (minute.items.length === 1) {
    const item = minute.items[0]!
    const span = item.start === 0 && item.end === 59
      ? ''
      : ` from :${pad2(item.start)} to :${pad2(item.end)}`
    const every = item.step === 1 ? 'Every minute' : `Every ${item.step} minutes`
    timePhrase = hourFull ? `${every}${span}` : `${every}${span}, ${hourClause(hour)}`
  } else {
    const minutes = `At minutes ${joinList(minute.values.map(String))}`
    timePhrase = hourFull ? `${minutes} past every hour` : `${minutes} past the hour, ${hourClause(hour)}`
  }

  // Day phrase + either-or note.
  let dayText = ''
  let dayRuleNote: string | null = null
  const domStarred = result.schedule.isDayOfMonthStarred
  const dowStarred = result.schedule.isDayOfWeekStarred

  if (domStarred || dowStarred) {
    // Vixie AND rule: both day sets must match.
    if (domAlways && dowAlways) {
      dayText = exactTime ? 'every day' : ''
    } else if (domAlways) {
      dayText = `${exactTime ? 'on ' : ''}${dayNamePhrase(dow)}`
    } else if (dowAlways) {
      dayText = `on ${domPhrase(dom)}`
    } else {
      const article = dow.values.length === 1
        ? `a ${dayNamePhrase(dow)}`
        : `a ${joinList(dow.values.map(dayName)).replace(/ and (\w+)$/, ' or $1')}`
      dayText = `on ${domPhrase(dom)} if it is also ${article}`
    }
  } else if (domAlways || dowAlways) {
    // OR rule with one side always matching: the other restriction never matters.
    dayText = exactTime ? 'every day' : ''
  } else {
    // Vixie OR rule: either day set may match.
    dayText = `on ${domPhrase(dom)} or on ${dayNamePhrase(dow)}`
    dayRuleNote = `Runs on ${domPhrase(dom)} or on ${dayNamePhrase(dow)}, not only when both coincide.`
  }

  // Assemble.
  const monthText = monthFull ? '' : `in ${month.values.map(v => MONTH_NAMES[v - 1]).join(', ')}`
  let summary: string
  if (dayText === '') {
    summary = timePhrase
  } else if (exactTime) {
    summary = `${timePhrase} ${dayText}`
  } else {
    summary = `${timePhrase}, ${dayText}`
  }
  if (monthText) summary += ` ${monthText}`

  return {
    summary: `${summary.charAt(0).toUpperCase()}${summary.slice(1)}.`,
    dayRuleNote,
  }
}

/** Five rows for any result that has fields; [] for expression-level errors. */
export function buildBreakdown(result: CronParseResult): CronBreakdownRow[] {
  if (!result.ok && result.error !== null) return []
  return result.fields.map(field => ({
    name: field.name,
    label: CRON_FIELD_LABELS[field.name],
    raw: field.raw,
    meaning: field.ok ? describeField(field) : null,
    error: field.ok ? null : field.error,
  }))
}