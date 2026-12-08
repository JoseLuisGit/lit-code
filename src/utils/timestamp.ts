import type {
  EpochUnit,
  FormattedTimestamps,
  TimestampParseResult,
  UnitMode,
} from '../types/timestamp'

// --- Range guard -----------------------------------------------------------

/** Largest |ms| a JS Date can represent (100_000_000 days from the epoch). */
const MAX_ABS_MS = 8.64e15

function inDateRange(ms: number): boolean {
  return Number.isFinite(ms) && Math.abs(ms) <= MAX_ABS_MS
}

// --- Epoch parsing ----------------------------------------------------------

/**
 * Decides whether a bare integer is seconds or milliseconds since the epoch.
 * Values with magnitude >= 1e12 (year ~33658 in seconds) are treated as
 * milliseconds; everything smaller is treated as seconds.
 */
export function detectEpochUnit(numeric: number): EpochUnit {
  return Math.abs(numeric) >= 1e12 ? 'milliseconds' : 'seconds'
}

const INTEGER_RE = /^-?\d+$/

function parseEpochString(raw: string, unitMode: UnitMode): TimestampParseResult {
  const numeric = Number(raw)
  if (!Number.isFinite(numeric)) {
    return { ok: false, error: 'That number is too large to be a timestamp.' }
  }

  let ms: number
  let unit: EpochUnit
  switch (unitMode) {
    case 'seconds':
      ms = numeric * 1000
      unit = 'seconds'
      break
    case 'milliseconds':
      ms = numeric
      unit = 'milliseconds'
      break
    default:
      unit = detectEpochUnit(numeric)
      ms = unit === 'seconds' ? numeric * 1000 : numeric
  }

  if (!inDateRange(ms)) {
    return { ok: false, error: 'Timestamp is outside the representable date range (±273972 years from 1970).' }
  }

  return { ok: true, kind: 'epoch', ms, unit }
}

// --- Date parsing -----------------------------------------------------------

function parseDateString(raw: string): TimestampParseResult {
  let parsed = Date.parse(raw)
  if (Number.isNaN(parsed)) {
    // "2026-12-08 14:30:00" is rejected by some engines — retry as ISO.
    const isoFallback = raw.replace(' ', 'T')
    parsed = Date.parse(isoFallback)
  }
  if (Number.isNaN(parsed)) {
    return { ok: false, error: 'Could not understand that date. Try "2026-12-08 14:30" or ISO 8601.' }
  }
  if (!inDateRange(parsed)) {
    return { ok: false, error: 'That year is outside the representable range (±273972 years from 1970).' }
  }
  return { ok: true, kind: 'date', ms: parsed }
}

// --- Public parser ----------------------------------------------------------

/**
 * Parses converter input as either a bare Unix timestamp (seconds or
 * milliseconds) or a human date string. `unitMode` only applies to epoch
 * input and lets the user override auto-detection.
 */
export function parseTimestampInput(input: string, unitMode: UnitMode = 'auto'): TimestampParseResult {
  const trimmed = input.trim()
  if (!trimmed) return { ok: false, error: '' }
  if (INTEGER_RE.test(trimmed)) return parseEpochString(trimmed, unitMode)
  return parseDateString(trimmed)
}

// --- Formatting -------------------------------------------------------------

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

/** "YYYY-MM-DD HH:mm:ss" built from the local-time getters of `date`. */
export function formatLocalDateTime(date: Date): string {
  return (
    `${String(date.getFullYear()).padStart(4, '0')}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  )
}

/** "YYYY-MM-DD HH:mm:ss" built from the UTC getters of `date`. */
export function formatUtcDateTime(date: Date): string {
  return (
    `${String(date.getUTCFullYear()).padStart(4, '0')}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ` +
    `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`
  )
}

function plural(n: number, unit: string): string {
  return `${n} ${unit}${Math.abs(n) === 1 ? '' : 's'}`
}

/**
 * English relative distance between `targetMs` and `nowMs`, e.g.
 * "in 3 hours", "2 days ago". Uses calendar-agnostic approximations, which
 * is appropriate for a dev tool rather than exact civil-calendar arithmetic.
 */
export function formatRelative(targetMs: number, nowMs: number): string {
  const diff = targetMs - nowMs
  if (diff === 0) return 'now'

  const future = diff > 0
  const abs = Math.abs(diff)
  const seconds = Math.round(abs / 1000)
  const minutes = Math.round(abs / 60_000)
  const hours = Math.round(abs / 3_600_000)
  const days = Math.round(abs / 86_400_000)

  let text: string
  if (seconds < 5) text = 'a few seconds'
  else if (minutes < 60) text = plural(minutes, 'minute')
  else if (hours < 24) text = plural(hours, 'hour')
  else if (days < 30) text = plural(days, 'day')
  else if (days < 365) text = plural(Math.round(days / 30), 'month')
  else text = plural(Math.floor(abs / 31_557_600_000), 'year')

  return future ? `in ${text}` : `${text} ago`
}

/** IANA time zone name of the runtime, e.g. "America/Caracas". */
export function resolveTimeZoneName(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'local'
  } catch {
    return 'local'
  }
}

/** Builds every display representation of one instant in milliseconds. */
export function buildTimestamps(ms: number, nowMs: number = Date.now()): FormattedTimestamps {
  const date = new Date(ms)
  return {
    epochSeconds: Math.floor(date.getTime() / 1000),
    epochMilliseconds: ms,
    localDateTime: formatLocalDateTime(date),
    utcDateTime: `${formatUtcDateTime(date)} UTC`,
    iso8601: date.toISOString(),
    relative: formatRelative(ms, nowMs),
    timeZoneName: resolveTimeZoneName(),
  }
}

/** Current instant (ms since epoch) — handy for "use now" actions and tests. */
export function unixNow(): number {
  return Date.now()
}