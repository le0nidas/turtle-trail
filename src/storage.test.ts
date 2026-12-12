import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadWorkspace, saveWorkspace, STORAGE_KEY } from './storage'
import { examples } from './logo/catalog'

afterEach(() => vi.unstubAllGlobals())

describe('browser workspace', () => {
  it('restores valid projects', () => {
    const workspace = { version: 1, title: 'A little star', code: 'fd 10' }
    vi.stubGlobal('localStorage', { getItem: (key: string) => key === STORAGE_KEY ? JSON.stringify(workspace) : null })
    expect(loadWorkspace()).toEqual(workspace)
  })
  it('saves and restores separate library attachments', () => {
    const workspace = {
      version: 1 as const, title: 'Shapes', code: 'shape',
      libraries: [{ name: 'shapes.logo', code: 'to shape ; My shape\nfd 10\nend' }],
    }
    const setItem = vi.fn()
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(workspace), setItem })
    expect(loadWorkspace()).toEqual(workspace)
    expect(saveWorkspace(workspace)).toBe(true)
    expect(setItem).toHaveBeenCalledWith(STORAGE_KEY, JSON.stringify(workspace))
  })
  it.each([
    'not an array', [null], [{ name: 'bad.logo', code: '\0' }],
    [{ name: 'large.logo', code: 'x'.repeat(40_000) }],
  ].map(libraries => ({ libraries })))('discards corrupt library metadata without losing the editor code', ({ libraries }) => {
    const workspace = { version: 1, title: 'Keep me', code: 'fd 25', libraries }
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(workspace) })
    expect(loadWorkspace()).toEqual({ version: 1, title: 'Keep me', code: 'fd 25' })
  })
  it.each(['not json', '{}', '{"version":2,"title":"x","code":"y"}', '{"version":1,"title":7,"code":false}'])('falls back safely for invalid data: %s', raw => {
    vi.stubGlobal('localStorage', { getItem: () => raw })
    expect(loadWorkspace().code).toBe(examples[0].code)
  })
  it('does not throw when storage is blocked or full', () => {
    vi.stubGlobal('localStorage', {
      getItem() { throw new Error('blocked') },
      setItem() { throw new Error('full') },
    })
    expect(loadWorkspace().code).toBe(examples[0].code)
    expect(saveWorkspace({ version: 1, title: 'My project', code: 'fd 20' })).toBe(false)
  })
})
