import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

beforeEach(() => {
  vi.resetModules()
  vi.stubGlobal('window', {})
})
afterEach(() => vi.unstubAllGlobals())

describe('analytics', () => {
  it('counts the initial section once and counts actual section changes', async () => {
    const count = vi.fn()
    window.goatcounter = { count }
    const { trackPageView } = await import('./analytics')
    trackPageView('playground')
    trackPageView('playground')
    trackPageView('exercises')
    trackPageView('exercises')
    trackPageView('playground')
    expect(count.mock.calls.map(([data]) => data.path)).toEqual(['/en/playground', '/en/exercises', '/en/playground'])
    expect(count.mock.calls.every(([data]) => data.event === false)).toBe(true)
  })

  it('queues early interactions and flushes in order when the script loads', async () => {
    const script = new EventTarget()
    vi.stubGlobal('document', { getElementById: () => script })
    const { initializeAnalytics, trackPageView, trackEvent } = await import('./analytics')
    initializeAnalytics()
    trackPageView('playground')
    trackPageView('exercises')
    trackEvent('exercise-create')
    const count = vi.fn()
    window.goatcounter = { count, filter: () => false }
    script.dispatchEvent(new Event('load'))
    expect(count.mock.calls.map(([data]) => data.path)).toEqual(['/en/playground', '/en/exercises', 'en/exercise-create'])
    expect(count.mock.calls[2][0]).toEqual({
      path: 'en/exercise-create', title: 'exercise-create (en)', event: true, no_session: true,
    })
  })

  it('records repeated action clicks without deduplicating events', async () => {
    const count = vi.fn()
    window.goatcounter = { count }
    const { trackEvent } = await import('./analytics')
    trackEvent('exercise-create')
    trackEvent('exercise-create')
    expect(count).toHaveBeenCalledTimes(2)
    expect(count.mock.calls[0][0].no_session).toBe(true)
  })

  it('honors GoatCounter filtering for local visits and bots', async () => {
    const count = vi.fn()
    window.goatcounter = { count, filter: () => 'local address' }
    const { trackPageView, trackEvent } = await import('./analytics')
    trackPageView('playground')
    trackEvent('exercise-create')
    expect(count).not.toHaveBeenCalled()
  })

  it('bounds queued events while the script is unavailable', async () => {
    const { trackEvent } = await import('./analytics')
    for (let index = 0; index < 100; index++) trackEvent('exercise-create')
    const count = vi.fn()
    window.goatcounter = { count }
    trackEvent('exercise-test')
    expect(count).toHaveBeenCalledTimes(50)
  })

  it('does not interrupt user actions when counting fails', async () => {
    window.goatcounter = { count: () => { throw new Error('Blocked') } }
    const { trackEvent } = await import('./analytics')
    expect(() => trackEvent('exercise-create')).not.toThrow()
    window.goatcounter = undefined
    expect(() => trackEvent('exercise-create')).not.toThrow()
  })

  it('records the active language on views and events, including saved Greek preference', async () => {
    const count = vi.fn()
    window.goatcounter = { count }
    const { trackPageView, trackEvent, trackControl } = await import('./analytics')
    trackPageView('playground', 'el')
    trackPageView('playground', 'el')
    trackControl('playground', 'preview-on')
    trackEvent('site-language', 'en')
    trackPageView('playground', 'en')
    trackEvent('playground-new')
    expect(count.mock.calls.map(([data]) => data.path)).toEqual([
      '/el/playground', 'el/playground-preview-on', 'en/site-language', '/en/playground', 'en/playground-new',
    ])
  })
})
