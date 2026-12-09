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

export interface CronRunsResult {
  /** Epoch ms of each run, ascending. */
  runs: number[]
  /** True when the 5-year horizon was reached before `count` runs were found. */
  isExhausted: boolean
}

export interface CronDescription {
  summary: string
  /** Set only when the OR day rule applies. */
  dayRuleNote: string | null
}

export interface CronBreakdownRow {
  name: CronFieldName
  /** Display label from CRON_FIELD_LABELS. */
  label: string
  raw: string
  /** null when the field failed. */
  meaning: string | null
  error: string | null
}

export interface CronExample {
  id: string
  label: string
  expression: string
}

export interface CronRunRow {
  ms: number
  /** Formatted with formatRun in the active zone. */
  label: string
  /** Only set on the first row, relative to "now". */
  relative: string | null
}