import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import UuidGeneratorView from '../../src/views/UuidGeneratorView.vue'
import ToolHeader from '../../src/components/ToolHeader.vue'

const uuid = '123e4567-e89b-42d3-a456-426614174000'
let writeText: ReturnType<typeof vi.fn>

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('crypto', { randomUUID: () => uuid })
  writeText = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(navigator, 'clipboard')
})

function render() {
  const wrapper = mount(UuidGeneratorView, {
    global: { stubs: { ToolHeader: true } },
    attachTo: document.body,
  })
  return wrapper
}

function button(wrapper: ReturnType<typeof render>, text: string) {
  const found = wrapper.findAll('button').find(item => item.text() === text)
  if (!found) throw new Error(`Missing button: ${text}`)
  return found
}

describe('UuidGeneratorView', () => {
  it('starts empty with instructions and disabled Copy all', () => {
    const wrapper = render()
    expect(wrapper.text()).toContain('Generate UUID v4 identifiers locally')
    expect(wrapper.find('[data-testid="uuid-results"]').exists()).toBe(false)
    expect(button(wrapper, 'Copy all').attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })

  it('exposes a labeled integer quantity and generates a single UUID', async () => {
    const wrapper = render()
    const input = wrapper.get('#uuid-quantity')
    expect(wrapper.find('label[for="uuid-quantity"]').text()).toBe('Quantity')
    expect(input.attributes()).toMatchObject({ type: 'number', min: '1', max: '1000', step: '1' })
    expect(input.element.value).toBe('10')
    await button(wrapper, 'Generate one').trigger('click')
    expect(wrapper.findAll('[data-testid="uuid-row"]')).toHaveLength(1)
    expect(wrapper.get('[data-testid="uuid-row"] code').text()).toBe(uuid)
    expect(button(wrapper, 'Copy all').attributes('disabled')).toBeUndefined()
    wrapper.unmount()
  })

  it('replaces results with a batch and preserves them when quantity is invalid', async () => {
    const wrapper = render()
    await wrapper.get('#uuid-quantity').setValue('3')

    expect((wrapper.get('#uuid-quantity').element as HTMLInputElement).value).toBe('3')
    await button(wrapper, 'Generate batch').trigger('click')
    expect(wrapper.findAll('[data-testid="uuid-row"]')).toHaveLength(3)
    await wrapper.get('#uuid-quantity').setValue('0')
    await button(wrapper, 'Generate batch').trigger('click')
    expect(wrapper.find('[role="alert"]').text()).toBe('Enter a whole number between 1 and 1,000.')
    expect(wrapper.get('[role="alert"]').attributes('id')).toBe('uuid-error')
    expect(wrapper.get('#uuid-quantity').attributes('aria-invalid')).toBe('true')
    expect(wrapper.get('#uuid-quantity').attributes('aria-describedby')).toBe('uuid-error')
    expect(wrapper.findAll('[data-testid="uuid-row"]')).toHaveLength(3)
    await button(wrapper, 'Generate one').trigger('click')
    expect(wrapper.get('[role="alert"]').text()).toBe('')
    expect(wrapper.findAll('[data-testid="uuid-row"]')).toHaveLength(1)
    wrapper.unmount()
  })

  it('copies an individual row and the whole batch with live feedback', async () => {
    const wrapper = render()
    await button(wrapper, 'Generate batch').trigger('click')
    await wrapper.get('[aria-label="Copy UUID 1"]').trigger('click')
    await flushPromises()
    expect(writeText).toHaveBeenNthCalledWith(1, uuid)
    expect(wrapper.get('[role="status"][aria-live="polite"]').text()).toBe('UUID copied.')
    await button(wrapper, 'Copy all').trigger('click')
    await flushPromises()
    expect(writeText).toHaveBeenNthCalledWith(2, Array(10).fill(uuid).join('\n'))
    expect(wrapper.get('[role="status"]').text()).toBe('All UUIDs copied.')
    await vi.advanceTimersByTimeAsync(2000)
    expect(wrapper.get('[role="status"]').text()).toBe('')
    wrapper.unmount()
  })

  it('exposes clipboard failures as an alert', async () => {
    writeText.mockRejectedValue(new Error('Permission denied'))
    const wrapper = render()
    await button(wrapper, 'Generate one').trigger('click')
    await wrapper.get('[aria-label="Copy UUID 1"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe('Unable to copy. Check clipboard permissions and use HTTPS or localhost.')
    expect(wrapper.get('[role="status"]').text()).toBe('')
    wrapper.unmount()
  })

  it('renders large batches in a bounded scrollable container without clipping UUIDs', async () => {
    const wrapper = render()
    await wrapper.get('#uuid-quantity').setValue('1000')
    await button(wrapper, 'Generate batch').trigger('click')
    const rows = wrapper.findAll('[data-testid="uuid-row"]')
    expect(rows).toHaveLength(1000)
    expect(rows[999].get('code').text()).toBe(uuid)
    const list = wrapper.get('[data-testid="uuid-results"]')
    expect(list.classes()).toEqual(expect.arrayContaining(['overflow-y-auto', 'max-h-96']))
    expect(rows[0].get('code').classes()).toContain('break-all')
    expect(wrapper.get('.flex-wrap').exists()).toBe(true)
    wrapper.unmount()
  })
})