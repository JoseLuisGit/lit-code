import { describe, expect, it } from 'vitest'
import { CRON_FIELD_LABELS, parseCron } from '../../src/utils/cron'
import type { CronFieldName, CronParseResult } from '../../src/types/cron'

function okFlags(result: CronParseResult): boolean[] {
  if (result.ok) throw new Error('Expected a failing parse, but parsing succeeded.')
  return result.fields.map(field => field.ok)
}

function errorOf(result: CronParseResult, name: CronFieldName): string {
  if (result.ok) throw new Error(`Expected field "${name}" to fail, but parsing succeeded.`)
  const field = result.fields.find(entry => entry.name === name)
  if (!field || field.ok) throw new Error(`Expected field "${name}" to be present and failing.`)
  return field.error
}

describe('parseCron — success cases', () => {
  it('parses a stepped schedule with a weekday range', () => {
    // given
    const expression = '*/15 9-17 * * 1-5'
    // when
    const result = parseCron(expression)
    // then
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.macro).toBeNull()
    expect(result.schedule.minute).toEqual([0, 15, 30, 45])
    expect(result.schedule.hour).toEqual([9, 10, 11, 12, 13, 14, 15, 16, 17])
    expect(result.schedule.dayOfWeek).toEqual([1, 2, 3, 4, 5])
    expect(result.schedule.isDayOfMonthStarred).toBe(true)
    expect(result.schedule.isDayOfWeekStarred).toBe(false)
  })

  it('parses a comma-separated day-of-month list', () => {
    // given
    // when
    const result = parseCron('0 0 1,15 * *')
    // then
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.schedule.dayOfMonth).toEqual([1, 15])
  })

  it('parses a range with a step', () => {
    // given
    // when
    const result = parseCron('5-20/5 * * * *')
    // then
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.schedule.minute).toEqual([5, 10, 15, 20])
  })

  it('treats "start/step" as running from start to the field maximum', () => {
    // given
    // when
    const result = parseCron('10/20 * * * *')
    // then
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.schedule.minute).toEqual([10, 30, 50])
    expect(result.fields[0].items).toEqual([{ start: 10, end: 59, step: 20, isWildcard: false }])
  })

  it('accepts case-insensitive month names in a range', () => {
    // given
    // when
    const result = parseCron('0 0 * JAN-mar *')
    // then
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.schedule.month).toEqual([1, 2, 3])
  })

  it('resolves SUN at the end of a weekday range to 7 and folds it to 0', () => {
    // given
    // when
    const result = parseCron('0 0 * * FRI-SUN')
    // then
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.schedule.dayOfWeek).toEqual([0, 5, 6])
  })

  it('folds a numeric Sunday (7) into 0', () => {
    // given
    // when
    const result = parseCron('0 0 * * 7')
    // then
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.schedule.dayOfWeek).toEqual([0])
  })

  it('accepts a step larger than the field range', () => {
    // given
    // when
    const result = parseCron('*/90 * * * *')
    // then
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.schedule.minute).toEqual([0])
  })

  it('keeps a starred stepped day-of-month field starred', () => {
    // given
    // when
    const result = parseCron('0 0 */2 * 1')
    // then
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.schedule.isDayOfMonthStarred).toBe(true)
    expect(result.schedule.dayOfMonth).toEqual([1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 31])
  })

  it('expands a macro case-insensitively and trims surrounding whitespace', () => {
    // given
    const expression = '  @DAILY  '
    // when
    const result = parseCron(expression)
    // then
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.macro).toBe('@daily')
    expect(result.fields.map(field => field.raw)).toEqual(['0', '0', '*', '*', '*'])
  })

  it.each(['@annually', '@yearly'])('expands %s to the first of January', (macro) => {
    // given
    // when
    const result = parseCron(macro)
    // then
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.fields.map(field => field.raw)).toEqual(['0', '0', '1', '1', '*'])
  })

  const macroCases: [string, string[]][] = [
    ['@monthly', ['0', '0', '1', '*', '*']],
    ['@weekly', ['0', '0', '*', '*', '0']],
    ['@midnight', ['0', '0', '*', '*', '*']],
    ['@hourly', ['0', '*', '*', '*', '*']],
  ]

  it.each(macroCases)('expands %s to the raw fields %j', (macro, raw) => {
    // given
    // when
    const result = parseCron(macro)
    // then
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.fields.map(field => field.raw)).toEqual(raw)
  })

  it('parses tabs, repeated spaces and names like their canonical numeric form', () => {
    // given
    // when
    const spaced = parseCron('0\t9  * jan-mar mon-fri')
    const canonical = parseCron('0 9 * 1-3 1-5')
    // then
    expect(spaced.ok).toBe(true)
    expect(canonical.ok).toBe(true)
    if (!spaced.ok || !canonical.ok) return
    expect(spaced.schedule).toEqual(canonical.schedule)
  })
})

describe('parseCron — failure cases', () => {
  it('rejects a field count that is not five', () => {
    // given
    const expression = '* * *'
    // when
    const result = parseCron(expression)
    // then
    expect(result).toEqual({
      ok: false,
      error: 'Expected 5 fields (minute hour day-of-month month day-of-week), got 3.',
      fields: [],
    })
  })

  it('rejects @reboot with an explanatory message', () => {
    // given
    // when
    const result = parseCron('@reboot')
    // then
    expect(result).toEqual({
      ok: false,
      error: '@reboot runs once at startup and has no schedule to explain.',
      fields: [],
    })
  })

  it('rejects an unknown macro', () => {
    // given
    // when
    const result = parseCron('@foo')
    // then
    expect(result).toEqual({
      ok: false,
      error: 'Unknown macro "@foo".',
      fields: [],
    })
  })

  it('reports an out-of-range hour and keeps the other fields valid', () => {
    // given
    const expression = '0 25 * * *'
    // when
    const result = parseCron(expression)
    // then
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error).toBeNull()
    expect(okFlags(result)).toEqual([true, false, true, true, true])
    expect(errorOf(result, 'hour')).toBe('hour: 25 is out of range (0–23).')
  })

  it('reports every invalid field at once', () => {
    // given
    // when
    const result = parseCron('99 25 * * *')
    // then
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(okFlags(result)).toEqual([false, false, true, true, true])
    expect(errorOf(result, 'minute')).toBe('minute: 99 is out of range (0–59).')
    expect(errorOf(result, 'hour')).toBe('hour: 25 is out of range (0–23).')
  })

  it('rejects a reversed numeric range', () => {
    // given
    // when
    const result = parseCron('0 17-9 * * *')
    // then
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(errorOf(result, 'hour')).toBe(
      'hour: range 17-9 is reversed; the start must not be greater than the end.',
    )
  })

  it('rejects a reversed weekday range with a wrap hint', () => {
    // given
    // when
    const result = parseCron('0 0 * * 5-0')
    // then
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(errorOf(result, 'dayOfWeek')).toBe(
      'day of week: range 5-0 is reversed; use 5-7 to wrap to Sunday.',
    )
  })

  it('rejects a zero step', () => {
    // given
    // when
    const result = parseCron('*/0 * * * *')
    // then
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(errorOf(result, 'minute')).toBe('minute: step "0" must be a whole number of at least 1.')
  })

  it('rejects a non-numeric step', () => {
    // given
    // when
    const result = parseCron('*/x * * * *')
    // then
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(errorOf(result, 'minute')).toBe('minute: step "x" must be a whole number of at least 1.')
  })

  it('rejects an empty item in a list', () => {
    // given
    // when
    const result = parseCron('1,,2 * * * *')
    // then
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(errorOf(result, 'minute')).toBe('minute: empty item in list "1,,2".')
  })

  it('rejects an unknown month name', () => {
    // given
    // when
    const result = parseCron('0 0 * FOO *')
    // then
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(errorOf(result, 'month')).toBe('month: "FOO" is not a valid value.')
  })

  it('rejects weekday names outside the day-of-week field', () => {
    // given
    // when
    const result = parseCron('0 MON * * *')
    // then
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(errorOf(result, 'hour')).toBe('hour: "MON" is not a valid value.')
  })
})

describe('CRON_FIELD_LABELS', () => {
  it('labels every field name for display', () => {
    // given
    // when
    const labels = CRON_FIELD_LABELS
    // then
    expect(labels).toEqual({
      minute: 'minute',
      hour: 'hour',
      dayOfMonth: 'day of month',
      month: 'month',
      dayOfWeek: 'day of week',
    })
  })
})