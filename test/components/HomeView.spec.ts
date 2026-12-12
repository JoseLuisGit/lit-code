import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import HomeView from '../../src/views/HomeView.vue'
import { toolRegistry } from '../../src/tools/registry'

function mountCatalogue() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: ['/', ...toolRegistry.map(tool => '/' + tool.id)].map(path => ({
      path, component: { template: '<div />' },
    })),
  })
  return mount(HomeView, { global: { plugins: [router], stubs: { ThemeSelector: true } } })
}

describe('tool catalogue', () => {
  it('turns a task search into a navigable link', async () => {
    // given
    const view = mountCatalogue()

    // when
    await view.get('input[type="search"]').setValue(' EPOCH ')

    // then
    expect(view.findAll('a').map(link => link.attributes('href'))).toEqual(['/timestamp'])
    view.unmount()
  })

  it('shows the query when nothing matches', async () => {
    // given
    const view = mountCatalogue()

    // when
    await view.get('input[type="search"]').setValue('no such tool')

    // then
    expect(view.findAll('a')).toHaveLength(0)
    expect(view.get('[role="status"]').text()).toContain('no such tool')
    view.unmount()
  })

  it('recovers the whole catalogue after clearing an empty search', async () => {
    // given
    const view = mountCatalogue()
    await view.get('input[type="search"]').setValue('no such tool')

    // when
    await view.get('button').trigger('click')

    // then
    expect(view.findAll('a')).toHaveLength(toolRegistry.length)
    expect((view.get('input[type="search"]').element as HTMLInputElement).value).toBe('')
    view.unmount()
  })
})
