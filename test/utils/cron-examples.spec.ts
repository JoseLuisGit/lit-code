import { describe, expect, it } from 'vitest'
import { describeCron, parseCron } from '../../src/utils/cron'
import { cronExamples } from '../../src/utils/cron-examples'

describe('cronExamples', () => {
  it.each(cronExamples)('$label parses and has a summary', example => {
    // given
    const { expression } = example
    // when
    const result = parseCron(expression)
    // then
    expect(result.ok).toBe(true)
    if (result.ok) expect(describeCron(result).summary.length).toBeGreaterThan(0)
  })

  it('includes an example that triggers the either-day note', () => {
    // given
    const expressions = cronExamples.map(example => parseCron(example.expression))
    // when
    const notes = expressions.map(result => (result.ok ? describeCron(result).dayRuleNote : null))
    // then
    expect(notes.some(note => note !== null)).toBe(true)
  })
})
