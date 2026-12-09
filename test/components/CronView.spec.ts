import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import CronView from '../../src/views/CronView.vue'

let writeText: ReturnType<typeof vi.fn>
let originalTZ: string | undefined

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(Date.UTC(2026, 11, 8, 12, 0))
  originalTZ = process.env.TZ
  process.env.TZ = 'UTC'
  writeText = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(navigator, 'clipboard')
  if (originalTZ === undefined) delete process.env.TZ
  else process.env.TZ = originalTZ
})

function render(): VueWrapper {
  return mount(CronView, {
    global: { stubs: { ToolHeader: true } },
    attachTo: document.body,
  })
}

function button(wrapper: VueWrapper, text: string) {
  const found = wrapper.findAll('button').find(item => item.text() === text)
  if (!found) throw new Error(`Missing button: ${text}`)
  return found
}

async function typeExpression(wrapper: VueWrapper, expression: string) {
  await wrapper.get('input[data-testid="cron-input"]').setValue(expression)
  await flushPromises()
}

describe('CronView', () => {
  it('starts empty with a labelled input and instructions, without runs', () => {
    // given
    const wrapper = render()
    // when
    // then
    const label = wrapper.find('label[for="cron-input"]')
    expect(label.exists()).toBe(true)
    expect(label.text()).toBe('Cron expression')
    expect(wrapper.text()).toContain('Enter a cron expression to see what it means and when it runs.')
    expect(wrapper.find('[data-testid="cron-runs"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('shows the summary and five breakdown rows for a valid expression', async () => {
    // given
    const wrapper = render()
    // when
    await typeExpression(wrapper, '*/15 9-17 * * 1-5')
    // then
    expect(wrapper.get('[data-testid="cron-summary"]').text().length).toBeGreaterThan(0)
    expect(wrapper.findAll('[data-testid="cron-breakdown"] tbody tr')).toHaveLength(5)
    expect(wrapper.find('[data-testid="cron-runs"]').exists()).toBe(true)
    wrapper.unmount()
  })

  it('marks invalid fields and hides the summary and runs', async () => {
    // given
    const wrapper = render()
    // when
    await typeExpression(wrapper, '99 25 * * *')
    // then
    const invalid = wrapper.findAll('[data-testid="cron-breakdown"] tr[data-invalid="true"]')
    expect(invalid).toHaveLength(2)
    expect(invalid[0].text()).toContain('99')
    expect(invalid[0].text()).toContain('0–59')
    expect(invalid[1].text()).toContain('25')
    expect(invalid[1].text()).toContain('0–23')
    expect(wrapper.find('[data-testid="cron-summary"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="cron-runs"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('shows the field-count message under the input', async () => {
    // given
    const wrapper = render()
    // when
    await typeExpression(wrapper, '* *')
    // then
    expect(wrapper.find('[role="alert"]').text()).toBe(
      'Expected 5 fields (minute hour day-of-month month day-of-week), got 2.',
    )
    wrapper.unmount()
  })

  it('shows the day-rule note for 0 0 1 * 1', async () => {
    // given
    const wrapper = render()
    // when
    await typeExpression(wrapper, '0 0 1 * 1')
    // then
    expect(wrapper.get('[data-testid="cron-day-note"]').text()).toContain('Runs on')
    wrapper.unmount()
  })

  it('fills the input when an example chip is clicked', async () => {
    // given
    const wrapper = render()
    // when
    const chip = wrapper.findAll('button').find(item => item.text() === 'Every hour')
    expect(chip).toBeDefined()
    await chip?.trigger('click')
    await flushPromises()
    // then
    expect(wrapper.get('input[data-testid="cron-input"]').element).toHaveProperty(
      'value', '@hourly',
    )
    expect(wrapper.get('[data-testid="cron-summary"]').text()).toBe('At minute 0 past every hour.')
    wrapper.unmount()
  })

  it('toggles UTC with aria-pressed and re-labels the runs', async () => {
    // given
    process.env.TZ = 'America/New_York'
    const wrapper = render()
    await typeExpression(wrapper, '0 9 * * *')
    const localLabel = wrapper.get('[data-testid="cron-runs"] tbody tr td').text()
    // when
    await button(wrapper, 'UTC').trigger('click')
    await flushPromises()
    // then
    expect(button(wrapper, 'UTC').attributes('aria-pressed')).toBe('true')
    expect(button(wrapper, 'Local').attributes('aria-pressed')).toBe('false')
    // Local mode: now is 12:00 UTC = 07:00 EST, so today's 09:00 EST still runs.
    expect(localLabel).toBe('Tue 2026-12-08 09:00')
    // UTC mode: the schedule is evaluated in UTC, so the next 09:00 UTC is tomorrow.
    const utcLabel = wrapper.get('[data-testid="cron-runs"] tbody tr td').text()
    expect(utcLabel).toBe('Wed 2026-12-09 09:00')
    expect(utcLabel).not.toBe(localLabel)
    wrapper.unmount()
  })

  it('copies the description with live feedback', async () => {
    // given
    const wrapper = render()
    await typeExpression(wrapper, '0 9 * * *')
    // when
    await button(wrapper, 'Copy description').trigger('click')
    await flushPromises()
    // then
    expect(writeText).toHaveBeenCalledExactlyOnceWith(wrapper.get('[data-testid="cron-summary"]').text())
    expect(wrapper.get('[role="status"]').text()).toBe('Description copied.')
    await vi.advanceTimersByTimeAsync(2000)
    expect(wrapper.get('[role="status"]').text()).toBe('')
    wrapper.unmount()
  })
})