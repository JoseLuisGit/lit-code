import { describe, expect, it } from 'vitest'
import { buildBreakdown, describeCron, describeField, parseCron } from '../../src/utils/cron'
import type { CronParseSuccess } from '../../src/types/cron'

function successOf(expression: string): CronParseSuccess {
  const result = parseCron(expression)
  if (!result.ok) throw new Error(`Expected "${expression}" to parse successfully.`)
  return result
}

describe('describeCron — summaries', () => {
  it('describes a stepped weekday business-hours schedule', () => {
    // given
    // when
    const description = describeCron(successOf('*/15 9-17 * * 1-5'))
    // then
    expect(description.summary).toBe(
      'Every 15 minutes, between 09:00 and 17:59, Monday through Friday.',
    )
  })

  it('describes midnight every day naturally', () => {
    // given
    // when
    const plain = describeCron(successOf('0 0 * * *'))
    const macro = describeCron(successOf('@daily'))
    // then
    expect(plain.summary).toBe('At 00:00 every day.')
    expect(macro.summary).toBe(plain.summary)
  })

  it('describes "at minute 0 past every hour"', () => {
    // given
    // when
    const description = describeCron(successOf('0 * * * *'))
    // then
    expect(description.summary).toBe('At minute 0 past every hour.')
  })

  it('describes an exact time on a weekday', () => {
    // given
    // when
    const description = describeCron(successOf('30 9 * * 1'))
    // then
    expect(description.summary).toBe('At 09:30 on Monday.')
  })

  it('describes a plain minute step', () => {
    // given
    // when
    const description = describeCron(successOf('*/5 * * * *'))
    // then
    expect(description.summary).toBe('Every 5 minutes.')
  })

  it('describes the either-or day rule', () => {
    // given
    // when
    const description = describeCron(successOf('0 0 1 * 1'))
    // then
    expect(description.summary).toBe('At 00:00 on day 1 of the month or on Monday.')
    expect(description.dayRuleNote).toBe(
      'Runs on day 1 of the month or on Monday, not only when both coincide.',
    )
  })

  it('describes the AND day rule with a stepped day of month', () => {
    // given
    // when
    const description = describeCron(successOf('0 0 */2 * 1'))
    // then
    expect(description.summary).toBe(
      'At 00:00 on every 2nd day of the month if it is also a Monday.',
    )
    expect(description.dayRuleNote).toBeNull()
  })

  it('has no day rule note when only one day field is restricted', () => {
    // given
    // when
    const description = describeCron(successOf('30 9 * * 1'))
    // then
    expect(description.dayRuleNote).toBeNull()
  })
})

describe('describeCron — single hour, lists and stepped days', () => {
  it.each([
    ['* 9 * * *', 'Every minute, between 09:00 and 09:59.'],
    ['*/15 9 * * *', 'Every 15 minutes, between 09:00 and 09:59.'],
    ['0,30 9 * * *', 'At minutes 0 and 30 past the hour, between 09:00 and 09:59.'],
    ['0,30 * * * *', 'At minutes 0 and 30 past every hour.'],
    ['0 0 10-20/2 * *', 'At 00:00 on days 10, 12, 14, 16, 18 and 20 of the month.'],
    ['0 0 * * 1-5/2', 'At 00:00 on Mondays, Wednesdays and Fridays.'],
    ['0 0 * * */2', 'At 00:00 on Sundays, Tuesdays, Thursdays and Saturdays.'],
    ['0 0 1 * */2', 'At 00:00 on day 1 of the month if it is also a Sunday, Tuesday, Thursday or Saturday.'],
  ])('describes %s', (expression, expected) => {
    // given
    const parsed = successOf(expression)
    // when
    const description = describeCron(parsed)
    // then
    expect(description.summary).toBe(expected)
  })
})

describe('describeField — meanings', () => {
  it('describes every field of a business-hours schedule', () => {
    // given
    const result = successOf('*/15 9-17 * * 1-5')
    // when
    const meanings = result.fields.map(field => describeField(field))
    // then
    expect(meanings).toEqual([
      'every 15 minutes',
      '09 through 17',
      'every day',
      'every month',
      'Monday through Friday',
    ])
  })

  it('names the months of a list', () => {
    // given
    const result = successOf('0 0 * JAN,MAR *')
    // when
    const meaning = describeField(result.fields[3])
    // then
    expect(meaning).toBe('January, March')
  })

  it('describes a weekday range ending on Sunday', () => {
    // given
    const result = successOf('0 0 * * FRI-SUN')
    // when
    const meaning = describeField(result.fields[4])
    // then
    expect(meaning).toBe('Friday through Sunday')
  })
})

describe('buildBreakdown', () => {
  it('keeps valid fields meaningful when other fields fail', () => {
    // given
    const result = parseCron('99 25 * * *')
    // when
    const rows = buildBreakdown(result)
    // then
    expect(rows).toHaveLength(5)
    expect(rows[0]).toMatchObject({
      name: 'minute',
      label: 'minute',
      raw: '99',
      meaning: null,
      error: 'minute: 99 is out of range (0–59).',
    })
    expect(rows[1]).toMatchObject({
      name: 'hour',
      label: 'hour',
      raw: '25',
      meaning: null,
      error: 'hour: 25 is out of range (0–23).',
    })
    expect(rows[2]).toMatchObject({
      name: 'dayOfMonth',
      label: 'day of month',
      raw: '*',
      meaning: 'every day',
      error: null,
    })
  })

  it('returns no rows for an expression-level error', () => {
    // given
    const result = parseCron('* *')
    // when
    const rows = buildBreakdown(result)
    // then
    expect(rows).toEqual([])
  })
})