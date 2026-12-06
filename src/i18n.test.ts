import { afterEach, describe, expect, it, vi } from 'vitest'
import { LANGUAGE_KEY, loadLocale, translator } from './i18n'
import { categories, commands, examples, searchCommands } from './logo/catalog'
import { greek } from './translations'

afterEach(() => vi.unstubAllGlobals())

describe('language preference', () => {
  it('accepts Greek and otherwise defaults to English', () => {
    for (const [stored, expected] of [['el', 'el'], ['en', 'en'], ['fr', 'en'], [null, 'en']]) {
      const getItem = vi.fn(() => stored)
      vi.stubGlobal('localStorage', { getItem })
      expect(loadLocale()).toBe(expected)
      expect(getItem).toHaveBeenCalledWith(LANGUAGE_KEY)
    }
  })

  it('handles inaccessible storage', () => {
    vi.stubGlobal('localStorage', { getItem() { throw new Error('Blocked') } })
    expect(loadLocale()).toBe('en')
  })
})

describe('translations', () => {
  const t = translator('el')
  it('translates Greek and preserves English and unknown text', () => {
    expect(t('Run code')).toBe('Εκτέλεση κώδικα')
    expect(translator('en')('Run code')).toBe('Run code')
    expect(t('Untranslated diagnostic')).toBe('Untranslated diagnostic')
    expect(t('toString')).toBe('toString')
  })

  it('interpolates values without interpreting their contents', () => {
    expect(t('{count} of {total}', { count: 0, total: 26 })).toBe('0 από 26')
    expect(t('{count} of {total}', { count: '{total}', total: 26 })).toBe('{total} από 26')
  })

  it('translates unknown commands and suggestions without changing Logo names', () => {
    expect(t('Your turtle doesn\'t know “forwad” yet.')).toContain('«forwad»')
    expect(t('Did you mean forward? Find it in the command guide.')).toContain('εννοείς forward')
  })

  it('has translations for every command description, category and example label', () => {
    const labels = [...categories, ...commands.map(command => command.description),
      ...examples.flatMap(example => [example.name, example.description, example.level])]
    for (const label of labels) expect(greek, label).toHaveProperty(label)
  })

  it('preserves interpolation placeholders in every translation', () => {
    const placeholders = (text: string) => text.match(/\{\w+\}/g)?.sort() ?? []
    for (const [source, translation] of Object.entries(greek)) {
      expect(placeholders(translation), source).toEqual(placeholders(source))
    }
  })

  it('searches Greek descriptions with or without accents and retains aliases and filters', () => {
    expect(searchCommands('μπροστα', 'All', t).map(command => command.name)).toContain('forward')
    expect(searchCommands('ΜΠΡΟΣΤΆ', 'All', t).map(command => command.name)).toContain('forward')
    expect(searchCommands('fd', 'All', t).map(command => command.name)).toEqual(['forward'])
    expect(searchCommands('μπροστά', 'Numbers', t)).toEqual([])
  })
})
