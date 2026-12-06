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
