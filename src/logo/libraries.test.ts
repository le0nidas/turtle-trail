import { describe, expect, it } from 'vitest'
import { isLogoLibrary, programSource, withLibraries } from './libraries'
import { MAX_SOURCE_LENGTH } from './protocol'

describe('Logo library files', () => {
  it('accepts plain-text source with bounded filenames and content', () => {
    expect(isLogoLibrary({ name: 'shapes.logo', code: 'to shape\nend' })).toBe(true)
    for (const value of [null, {}, { name: '', code: '' }, { name: 7, code: '' },
      { name: 'x', code: '\0' }, { name: 'x', code: ' '.repeat(MAX_SOURCE_LENGTH + 1) },
      { name: 'x'.repeat(256), code: '' }]) {
      expect(isLogoLibrary(value)).toBe(false)
    }
  })

  it('exports dependencies in order and separates trailing comments from the next source', () => {
    expect(programSource('step', [
      { name: 'one.logo', code: 'to step fd 10 end ; tail' },
      { name: 'two.logo', code: 'to turn rt 90 end' },
    ])).toBe('to step fd 10 end ; tail\n\nto turn rt 90 end\n\nstep')
    expect(programSource('fd 10')).toBe('fd 10')
  })

  it('replaces matching filenames without duplication and moves replacements to the end', () => {
    const first = { name: 'one.logo', code: 'old' }
    const second = { name: 'two.logo', code: 'other' }
    const replacement = { name: 'one.logo', code: 'new' }
    expect(withLibraries([first, second], [replacement])).toEqual([second, replacement])
    expect(first.code).toBe('old')
  })
})
