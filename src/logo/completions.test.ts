import { CompletionContext } from '@codemirror/autocomplete'
import { EditorState } from '@codemirror/state'
import { describe, expect, it } from 'vitest'
import { translator } from '../i18n'
import { completeLogo } from './completions'
import type { LogoLibrary } from './libraries'

function complete(source: string, explicit = false, locale: 'en' | 'el' = 'en', pos?: number, libraries: LogoLibrary[] = []) {
  const state = EditorState.create({ doc: source })
  return completeLogo(new CompletionContext(state, pos ?? state.doc.length, explicit), translator(locale), libraries)
}

describe('Logo autocomplete', () => {
  it('suggests custom functions with their inline comments before running code', () => {
    const source = 'to my_func ; this is a custom func\nend\nmy'
    const result = complete(source)
    expect(result?.from).toBe(source.length - 2)
    expect(result?.options).toContainEqual({
      label: 'my_func', type: 'function custom',
      detail: 'this is a custom func', info: 'this is a custom func',
    })
  })

  it('suggests library functions and descriptions while keeping editor definitions first', () => {
    const libraries = [
      { name: 'first.logo', code: 'to my_func ; First description\nend' },
      { name: 'second.logo', code: 'to MY_FUNC ; Run code\nend\nto other ; Another function\nend' },
    ]
    const options = complete('my', false, 'el', undefined, libraries)?.options
    expect(options?.filter(option => option.label.toLowerCase() === 'my_func')).toEqual([
      { label: 'MY_FUNC', type: 'function custom', detail: 'Run code', info: 'Run code' },
    ])
    expect(options).toContainEqual(expect.objectContaining({ label: 'other', detail: 'Another function' }))
    expect(complete('to my_func ; Mine\nend\nmy', false, 'en', undefined, libraries)?.options
      .filter(option => option.label.toLowerCase() === 'my_func')).toEqual([
      { label: 'my_func', type: 'function custom', detail: 'Mine', info: 'Mine' },
    ])
  })

  it('hides private library helpers but keeps a single underscore and public functions available', () => {
    const libraries = [{
      name: 'helpers.logo',
      code: 'to _helper ; Private\nend\nto __ ; Private too\nend\nto _ ; Public underscore\nend\nto my_func ; Public\nend',
    }]
    for (const [source, explicit] of [['', true], ['_', false], ['_h', true]] as const) {
      const options = complete(source, explicit, 'en', undefined, libraries)?.options
      expect(options?.some(option => ['_helper', '__'].includes(option.label))).toBe(false)
      expect(options).toContainEqual({
        label: '_', type: 'function custom', detail: 'Public underscore', info: 'Public underscore',
      })
      expect(options).toContainEqual(expect.objectContaining({ label: 'my_func', detail: 'Public' }))
    }
  })

  it('still suggests underscore-prefixed definitions from the current editor', () => {
    const libraries = [{ name: 'helpers.logo', code: 'to _helper ; Library helper\nend' }]
    const options = complete('to _helper ; Local helper\nend\n_h', false, 'en', undefined, libraries)?.options
    expect(options?.filter(option => option.label === '_helper')).toEqual([{
      label: '_helper', type: 'function custom', detail: 'Local helper', info: 'Local helper',
    }])
  })

  it('handles indented, case-insensitive headers, inputs, and functions without comments', () => {
    const result = complete('  TO My_Shape :size :angle ;  Draw a shape; keep turning  \r\nend\r\nto plain\nend\nmy_')
    expect(result?.options).toContainEqual({
      label: 'My_Shape', type: 'function custom',
      detail: 'Draw a shape; keep turning', info: 'Draw a shape; keep turning',
    })
    expect(result?.options).toContainEqual({
      label: 'plain', type: 'function custom', detail: undefined, info: undefined,
    })
  })

  it('ignores commented declarations and incomplete or invalid names', () => {
    const result = complete('; to fake ; Not a function\n  ; to hidden\nprint "to\n to\n to 123\n to bad-name\nmy')
    expect(result?.options.filter(option => ['fake', 'hidden', '123', 'bad', 'bad-name'].includes(option.label))).toEqual([])
  })

  it('deduplicates names case-insensitively using the latest declaration', () => {
    const result = complete('to my_func ; Old\nend\nto MY_FUNC ; New\nend\nmy')
    expect(result?.options.filter(option => option.label.toLowerCase() === 'my_func')).toEqual([
      { label: 'MY_FUNC', type: 'function custom', detail: 'New', info: 'New' },
    ])
  })

  it('keeps built-ins localized without translating user descriptions or duplicating primitives', () => {
    const result = complete('to forward ; Custom\nend\nto my_func ; Run code\nend\nmy', false, 'el')
    expect(result?.options.filter(option => option.label === 'forward')).toEqual([
      expect.objectContaining({ type: 'function', detail: 'forward απόσταση' }),
    ])
    expect(result?.options).toContainEqual({
      label: 'my_func', type: 'function custom', detail: 'Run code', info: 'Run code',
    })
  })

  it('finds definitions below the cursor and while their bodies are unfinished', () => {
    expect(complete('my\nto my_func ; Still editing', false, 'en', 2)?.options).toContainEqual({
      label: 'my_func', type: 'function custom', detail: 'Still editing', info: 'Still editing',
    })
  })

  it('matches the entire name including underscores, dots, and question marks', () => {
    const source = 'to my_func.?\nend\nmy_func.?'
    expect(complete(source)?.from).toBe(source.lastIndexOf('my_func.?'))
  })

  it('only offers completions for an empty prefix when explicitly requested', () => {
    expect(complete('')).toBeNull()
    expect(complete('', true)?.options).toContainEqual(expect.objectContaining({ label: 'forward' }))
  })
})
