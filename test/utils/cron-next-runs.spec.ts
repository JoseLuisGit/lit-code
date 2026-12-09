import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { formatRun, nextRuns, parseCron } from '../../src/utils/cron'
import type { CronSchedule } from '../../src/types/cron'

function scheduleOf(expression: string): CronSchedule {
  const result = parseCron(expression)
  if (!result.ok) throw new Error(`Test schedule failed to parse: ${expression}`)
  return result.schedule
}

describe('nextRuns — UTC mode', () => {
  it('starts strictly after "now" even when now lands exactly on a match', () => {
    // given
    const withSeconds = Date.UTC(2026, 11, 8, 9, 0, 30)
    const exactMatch = Date.UTC(2026, 11, 8, 9, 0, 0, 0)
    // when
    const fromSeconds = nextRuns(scheduleOf('0 9 * * *'), withSeconds, 1, 'utc')
    const fromExact = nextRuns(scheduleOf('0 9 * * *'), exactMatch, 1, 'utc')
    // then
    expect(fromSeconds.runs).toEqual([Date.UTC(2026, 11, 9, 9, 0)])
    expect(fromExact.runs).toEqual([Date.UTC(2026, 11, 9, 9, 0)])
  })

  it('jumps to the next matching day after business hours', () => {
    // given
    const from = Date.UTC(2026, 11, 8, 17, 50) // Tuesday evening
    // when
    const result = nextRuns(scheduleOf('*/15 9-17 * * 1-5'), from, 3, 'utc')
    // then
    expect(result.runs).toEqual([
      Date.UTC(2026, 11, 9, 9, 0),
      Date.UTC(2026, 11, 9, 9, 15),
      Date.UTC(2026, 11, 9, 9, 30),
    ])
  })

  it('skips short months for day 31 instead of rolling into the next month', () => {
    // given
    const from = Date.UTC(2026, 0, 1)
    // when
    const result = nextRuns(scheduleOf('0 0 31 * *'), from, 7, 'utc')
    // then
    expect(result.runs).toEqual([
      Date.UTC(2026, 0, 31),
      Date.UTC(2026, 2, 31),
      Date.UTC(2026, 4, 31),
      Date.UTC(2026, 6, 31),
      Date.UTC(2026, 7, 31),
      Date.UTC(2026, 9, 31),
      Date.UTC(2026, 11, 31),
    ])
  })

  it('exhausts the horizon for a date that never exists', () => {
    // given
    const from = Date.UTC(2026, 11, 8)
    // when
    const result = nextRuns(scheduleOf('0 0 30 2 *'), from, 10, 'utc')
    // then
    expect(result.runs).toEqual([])
    expect(result.isExhausted).toBe(true)
  })

  it('finds the next leap day and exhausts the 5-year horizon', () => {
    // given
    const from = Date.UTC(2026, 11, 8)
    // when
    const result = nextRuns(scheduleOf('0 0 29 2 *'), from, 10, 'utc')
    // then
    expect(result.runs).toEqual([Date.UTC(2028, 1, 29)])
    expect(result.isExhausted).toBe(true)
  })

  it('matches day of month OR day of week when neither field is starred', () => {
    // given
    const from = Date.UTC(2026, 11, 1, 0, 0, 30)
    // when
    const result = nextRuns(scheduleOf('0 0 1 * 1'), from, 3, 'utc')
    // then
    expect(result.runs).toEqual([
      Date.UTC(2026, 11, 7),
      Date.UTC(2026, 11, 14),
      Date.UTC(2026, 11, 21),
    ])
  })

  it('matches the 1st of the month OR Mondays across a year rollover', () => {
    // given
    const from = Date.UTC(2026, 11, 28, 0, 0, 30)
    // when
    const result = nextRuns(scheduleOf('0 0 1 * 1'), from, 2, 'utc')
    // then
    expect(result.runs).toEqual([
      Date.UTC(2027, 0, 1), // Friday, day 1 of the month
      Date.UTC(2027, 0, 4), // Monday
    ])
  })

  it('requires both day fields when the day-of-month field is starred with a step', () => {
    // given
    const from = Date.UTC(2026, 11, 1)
    // when
    const result = nextRuns(scheduleOf('0 0 */2 * 1'), from, 2, 'utc')
    // then
    expect(result.runs).toEqual([
      Date.UTC(2026, 11, 7), // odd day that is also a Monday
      Date.UTC(2026, 11, 21),
    ])
  })

  it('treats Sunday expressed as 0 and 7 identically', () => {
    // given
    const from = Date.UTC(2026, 11, 8) // Tuesday
    // when
    const zero = nextRuns(scheduleOf('0 0 * * 0'), from, 3, 'utc')
    const seven = nextRuns(scheduleOf('0 0 * * 7'), from, 3, 'utc')
    // then
    expect(seven.runs).toEqual(zero.runs)
    expect(zero.runs[0]).toBe(Date.UTC(2026, 11, 13)) // Sunday
  })

  it('runs hourly for a step larger than the minute range', () => {
    // given
    const from = Date.UTC(2026, 11, 8, 12, 0)
    // when
    const result = nextRuns(scheduleOf('*/90 * * * *'), from, 2, 'utc')
    // then
    expect(result.runs).toEqual([
      Date.UTC(2026, 11, 8, 13, 0),
      Date.UTC(2026, 11, 8, 14, 0),
    ])
  })

  it('rolls over the year for a December 31 schedule', () => {
    // given
    const from = Date.UTC(2026, 11, 31, 23, 30)
    // when
    const result = nextRuns(scheduleOf('0 23 31 12 *'), from, 1, 'utc')
    // then
    expect(result.runs).toEqual([Date.UTC(2027, 11, 31, 23, 0)])
  })
})

describe('nextRuns — local mode (America/New_York)', () => {
  const originalTZ = process.env.TZ

  beforeEach(() => {
    process.env.TZ = 'America/New_York'
  })

  afterEach(() => {
    if (originalTZ === undefined) delete process.env.TZ
    else process.env.TZ = originalTZ
  })

  it('evaluates the schedule against local wall-clock time', () => {
    // given
    const from = Date.UTC(2026, 11, 8, 12, 0) // 07:00 EST
    // when
    const result = nextRuns(scheduleOf('0 9 * * *'), from, 1, 'local')
    // then
    expect(result.runs).toEqual([Date.UTC(2026, 11, 8, 14, 0)]) // 09:00 EST = 14:00 UTC
  })

  it('skips a wall-clock time removed by the spring-forward jump', () => {
    // given
    const from = Date.UTC(2027, 2, 13, 12, 0)
    // when
    const result = nextRuns(scheduleOf('30 2 * * *'), from, 2, 'local')
    // then
    expect(result.runs).toEqual([
      Date.UTC(2027, 2, 15, 6, 30), // 2027-03-15 02:30 EDT — 03-14 02:30 does not exist
      Date.UTC(2027, 2, 16, 6, 30), // 2027-03-16 02:30 EDT
    ])
  })

  it('runs a repeated wall time once across the fall-back jump', () => {
    // given
    const from = Date.UTC(2027, 10, 6, 12, 0)
    // when
    const result = nextRuns(scheduleOf('30 1 * * *'), from, 2, 'local')
    // then
    expect(result.runs).toEqual([
      Date.UTC(2027, 10, 7, 5, 30), // 2027-11-07 01:30 EDT, the first occurrence
      Date.UTC(2027, 10, 8, 6, 30), // 2027-11-08 01:30 EST
    ])
  })

  it('publishes each wall time once for an hourly schedule across the fall-back', () => {
    // given
    const from = Date.UTC(2027, 10, 7, 4, 0) // 2027-11-07 00:00 EDT
    // when
    const result = nextRuns(scheduleOf('0 * * * *'), from, 4, 'local')
    // then
    expect(result.runs).toEqual([
      Date.UTC(2027, 10, 7, 5, 0), // 01:00 EDT
      Date.UTC(2027, 10, 7, 7, 0), // 02:00 EST — the repeated 01:00 EST wall time is skipped
      Date.UTC(2027, 10, 7, 8, 0), // 03:00 EST
      Date.UTC(2027, 10, 7, 9, 0), // 04:00 EST
    ])
  })

  it('terminates and publishes minute 59 once across the fall-back', () => {
    // given
    const from = Date.UTC(2027, 10, 7, 4, 0) // 2027-11-07 00:00 EDT
    // when
    const result = nextRuns(scheduleOf('59 * * * *'), from, 4, 'local')
    // then
    expect(result.runs).toEqual([
      Date.UTC(2027, 10, 7, 4, 59), // 00:59 EDT
      Date.UTC(2027, 10, 7, 5, 59), // 01:59 EDT — the repeated 01:59 EST is skipped
      Date.UTC(2027, 10, 7, 7, 59), // 02:59 EST
      Date.UTC(2027, 10, 7, 8, 59), // 03:59 EST
    ])
  })

  it('terminates for a daily minute-59 schedule inside the repeated hour', () => {
    // given
    const from = Date.UTC(2027, 10, 6, 12, 0)
    // when
    const result = nextRuns(scheduleOf('59 1 * * *'), from, 2, 'local')
    // then
    expect(result.runs).toEqual([
      Date.UTC(2027, 10, 7, 5, 59), // 2027-11-07 01:59 EDT, the first occurrence
      Date.UTC(2027, 10, 8, 6, 59), // 2027-11-08 01:59 EST
    ])
  })

  it('formats a run with local wall-clock parts', () => {
    // given
    const ms = Date.UTC(2026, 11, 14, 14, 0) // 09:00 EST
    // when
    const label = formatRun(ms, 'local')
    // then
    expect(label).toBe('Mon 2026-12-14 09:00')
  })
})

describe('formatRun — UTC mode', () => {
  it('formats a run as "Mon 2026-12-14 09:00"', () => {
    // given
    const ms = Date.UTC(2026, 11, 14, 9, 0)
    // when
    const label = formatRun(ms, 'utc')
    // then
    expect(label).toBe('Mon 2026-12-14 09:00')
  })
})