import { createContext, useContext } from 'react'
import { greek } from './translations'

export type Locale = 'en' | 'el'
export type Translate = (text: string, values?: Record<string, string | number>) => string
export const LANGUAGE_KEY = 'turtle-trail-language'

export function loadLocale(): Locale {
  try { return localStorage.getItem(LANGUAGE_KEY) === 'el' ? 'el' : 'en' }
  catch { return 'en' }
}

export function translator(locale: Locale): Translate {
  return (text, values) => {
    if (locale === 'el') {
      const library = /^Library “(.+)”: ([\s\S]*)$/.exec(text)
      if (library) return `Βιβλιοθήκη «${library[1]}»: ${translator(locale)(library[2])}`
      const unknown = /^Your turtle doesn't know “(.+)” yet\.$/.exec(text)
      if (unknown) return `Η χελώνα σου δεν γνωρίζει ακόμα την εντολή «${unknown[1]}».`
      const suggestion = /^Did you mean (.+)\? Find it in the command guide\.$/.exec(text)
      if (suggestion) return `Μήπως εννοείς ${suggestion[1]}; Βρες την στον οδηγό εντολών.`
    }
    const translated = locale === 'el' && Object.hasOwn(greek, text) ? greek[text] : text
    return translated.replace(/\{(\w+)\}/g, (placeholder, key: string) => String(values?.[key] ?? placeholder))
  }
}

export const LanguageContext = createContext<{ locale: Locale; setLocale(locale: Locale): void; t: Translate }>({
  locale: 'en', setLocale: () => {}, t: translator('en'),
})

export function useLanguage() { return useContext(LanguageContext) }
