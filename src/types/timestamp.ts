export type EpochUnit = 'seconds' | 'milliseconds'

/** How the converter interprets a unit override from the UI toggle. */
export type UnitMode = 'auto' | EpochUnit

/** Kind of value detected in the converter input. */
export type InputKind = 'epoch' | 'date'

export interface ParseEpochResult {
  ok: true
  kind: 'epoch'
  /** Absolute time in milliseconds since the Unix epoch (1970-01-01T00:00:00Z). */
  ms: number
  unit: EpochUnit
}

export interface ParseDateResult {
  ok: true
  kind: 'date'
  /** Absolute time in milliseconds since the Unix epoch. */
  ms: number
}

export interface ParseErrorResult {
  ok: false
  error: string
}

export type TimestampParseResult = ParseEpochResult | ParseDateResult | ParseErrorResult

/** All human-readable representations of one instant, ready for display and copy. */
export interface FormattedTimestamps {
  epochSeconds: number
  epochMilliseconds: number
  /** "YYYY-MM-DD HH:mm:ss" in the browser's local time zone. */
  localDateTime: string
  /** "YYYY-MM-DD HH:mm:ss" in UTC (parts, not shifted). */
  utcDateTime: string
  /** ISO 8601 / RFC 3339 representation in UTC, e.g. "2026-12-08T18:30:00.000Z". */
  iso8601: string
  /** Human-readable distance from `now`, e.g. "in 3 hours" / "2 days ago". */
  relative: string
  /** IANA time zone name of the browser, e.g. "America/Caracas". */
  timeZoneName: string
}

/** One row in the converter's output list (label + copyable value). */
export interface TimestampOutputRow {
  label: string
  value: string
}