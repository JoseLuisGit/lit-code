import type {
  CronField,
  CronFieldItem,
  CronFieldName,
  CronFieldOk,
  CronParseResult,
  CronSchedule,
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