import { describe, it, expect } from 'vitest'
import { router } from '../../src/router/index'

describe('router', () => {
  it('resolves the home route', () => {
    expect(router.resolve('/').name).toBe('home')
  })

  it('resolves every tool route to its matching name', () => {
    const toolPaths = [
      'json-viewer',
      'text-compare',
      'base64',
      'url-encoder',
      'image-editor',
      'color-palette',
      'regex-tester',
      'jwt-decoder',
      'json-to-typescript',
      'uuid-generator',
      'timestamp',
      'cron-explainer',
    ]
    for (const path of toolPaths) {
      expect(router.resolve(`/${path}`).name, path).toBe(path)
    }
  })

  it('loads the UUID Generator view lazily', () => {
    const route = router.getRoutes().find(route => route.name === 'uuid-generator')
    expect(typeof route?.components?.default).toBe('function')
  })

  it('redirects unknown paths to home via the catch-all', () => {
    const resolved = router.resolve('/does-not-exist')
    expect(resolved.matched[0]?.redirect).toBe('/')
  })
})
