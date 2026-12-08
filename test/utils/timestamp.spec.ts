import { describe, it, expect } from 'vitest'
import {
  detectEpochUnit,
  parseTimestampInput,
  formatLocalDateTime,
  formatUtcDateTime,
  formatRelative,
  buildTimestamps,
} from '../../src/utils/timestamp'

describe('detectEpochUnit', () => {
  it('treats ~10-digit values as seconds', () => {
    expect(detectEpochUnit(1733630400)).toBe('seconds')
  })
  it('treats 13-digit values as milliseconds', () => {
    expect(detectEpochUnit(1733630400000)).toBe('milliseconds')
  })
  it('treats small values as seconds (e.g. year 2001 in ms is still < 1e12)', () => {
    // 978307200 seconds = 2001-01-01; as ms it would be 978307 → 1970.
    expect(detectEpochUnit(978307200)).toBe('seconds')
  })
  it('handles negative timestamps symmetrically', () => {
    expect(detectEpochUnit(-1733630400000)).toBe('milliseconds')
  })
})

describe('parseTimestampInput — epoch branch', () => {
  it('auto-detects seconds and converts to ms', () => {
    const r = parseTimestampInput('1733630400')
    expect(r.ok).toBe(true)
    if (!r.ok || r.kind !== 'epoch') return
    expect(r.unit).toBe('seconds')
    expect(r.ms).toBe(1733630400000)
  })

  it('auto-detects milliseconds and keeps them', () => {
    const r = parseTimestampInput('1733630400123')
    expect(r.ok).toBe(true)
    if (!r.ok || r.kind !== 'epoch') return
    expect(r.unit).toBe('milliseconds')
    expect(r.ms).toBe(1733630400123)
  })

  it('respects an explicit seconds override on a ms-looking value', () => {
    const r = parseTimestampInput('999999999999', 'seconds')
    expect(r.ok).toBe(true)
    if (!r.ok || r.kind !== 'epoch') return
    expect(r.unit).toBe('seconds')
    expect(r.ms).toBe(999999999999 * 1000)
  })

  it('respects an explicit milliseconds override on a seconds-looking value', () => {
    const r = parseTimestampInput('1500', 'milliseconds')
    expect(r.ok).toBe(true)
    if (!r.ok || r.kind !== 'epoch') return
    expect(r.unit).toBe('milliseconds')
    expect(r.ms).toBe(1500)
  })

  it('accepts pre-1970 negative timestamps', () => {
    const r = parseTimestampInput('-86400') // one day before the epoch, in seconds
    expect(r.ok).toBe(true)
    if (!r.ok || r.kind !== 'epoch') return
    expect(r.ms).toBe(-86400000)
  })

  it('rejects values outside the representable date range', () => {
    const r = parseTimestampInput('9'.repeat(30))
    expect(r.ok).toBe(false)
  })
})

describe('parseTimestampInput — date branch', () => {
  it('parses ISO 8601 dates', () => {
    const r = parseTimestampInput('2026-12-08T18:30:00Z')
    expect(r.ok).toBe(true)
    if (!r.ok || r.kind !== 'date') return
    expect(r.ms).toBe(Date.parse('2026-12-08T18:30:00Z'))
  })

  it('parses "YYYY-MM-DD HH:mm:ss" with a space separator', () => {
    const r = parseTimestampInput('2026-12-08 14:30:00')
    expect(r.ok).toBe(true)
    if (!r.ok || r.kind !== 'date') return
    expect(r.ms).toBe(new Date(2026, 11, 8, 14, 30, 0).getTime())
  })

  it('parses plain dates', () => {
    const r = parseTimestampInput('2026-01-15')
    expect(r.ok).toBe(true)
    if (!r.ok || r.kind !== 'date') return
    expect(new Date(r.ms).getUTCFullYear()).toBe(2026)
  })

  it('reports an error for unparseable text', () => {
    const r = parseTimestampInput('not a date at all!!')
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.error).toContain('Could not understand')
  })

  it('returns an empty result for blank input without erroring', () => {
    const r = parseTimestampInput('   ')
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.error).toBe('')
  })
})

describe('formatLocalDateTime / formatUtcDateTime', () => {
  it('formats UTC parts deterministically regardless of runtime time zone', () => {
    const date = new Date(Date.UTC(2026, 11, 8, 18, 3, 5))
    expect(formatUtcDateTime(date)).toBe('2026-12-08 18:03:05')
  })

  it('formats local parts using local getters', () => {
    const date = new Date(2026, 0, 5, 9, 7, 3) // local time constructor
    expect(formatLocalDateTime(date)).toBe('2026-01-05 09:07:03')
  })

  it('zero-pads all components', () => {
    const date = new Date(2026, 8, 1, 1, 2, 3) // Sept → month 8 stored as 8? no: 2026-09-01
    expect(formatLocalDateTime(date)).toBe('2026-09-01 01:02:03')
  })
})

describe('formatRelative', () => {
  const base = Date.parse('2026-06-01T12:00:00Z')

  it('returns "now" for the same instant', () => {
    expect(formatRelative(base, base)).toBe('now')
  })

  it('expresses future instants with "in"', () => {
    expect(formatRelative(base + 3 * 3_600_000, base)).toBe('in 3 hours')
    expect(formatRelative(base + 2 * 86_400_000, base)).toBe('in 2 days')
  })

  it('expresses past instants with "ago"', () => {
    expect(formatRelative(base - 5 * 60_000, base)).toBe('5 minutes ago')
    expect(formatRelative(base - 1 * 86_400_000, base)).toBe('1 day ago')
  })

  it('collapses sub-5-second differences', () => {
    expect(formatRelative(base + 2000, base)).toBe('in a few seconds')
  })

  it('uses months and years for larger distances', () => {
    expect(formatRelative(base + 90 * 86_400_000, base)).toBe('in 3 months')
    expect(formatRelative(base - 400 * 86_400_000, base)).toBe('1 year ago')
  })

  it('pluralizes correctly', () => {
    expect(formatRelative(base + 60_000, base)).toBe('in 1 minute')
    expect(formatRelative(base - 2 * 3_600_000, base)).toBe('2 hours ago')
  })
})

describe('buildTimestamps', () => {
  const ms = Date.UTC(2026, 11, 8, 18, 30, 0) // 2026-12-08T18:30:00Z

  it('produces consistent epoch outputs', () => {
    const t = buildTimestamps(ms, ms)
    expect(t.epochSeconds).toBe(Math.floor(ms / 1000))
    expect(t.epochMilliseconds).toBe(ms)
  })

  it('formats ISO 8601 deterministically in UTC', () => {
    const t = buildTimestamps(ms, ms)
    expect(t.iso8601).toBe('2026-12-08T18:30:00.000Z')
    expect(t.utcDateTime).toBe('2026-12-08 18:30:00 UTC')
  })

  it('computes relative against the provided now', () => {
    const t = buildTimestamps(ms, ms - 3_600_000)
    expect(t.relative).toBe('in 1 hour')
  })

  it('exposes a non-empty time zone name', () => {
    const t = buildTimestamps(ms, ms)
    expect(t.timeZoneName.length).toBeGreaterThan(0)
  })
})