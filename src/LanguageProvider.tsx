import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { LANGUAGE_KEY, LanguageContext, loadLocale, translator } from './i18n'

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState(loadLocale)
  const t = useMemo(() => translator(locale), [locale])
  useEffect(() => {
    document.documentElement.lang = locale
    document.title = t('Turtle Trail — Make your own little masterpiece')
    document.querySelector('meta[name="description"]')?.setAttribute('content',
      t('A little code. A lot of possibility. Learn Logo and make something wonderful with Turtle Trail.'))
    try { localStorage.setItem(LANGUAGE_KEY, locale) } catch { /* Language switching still works without storage. */ }
  }, [locale, t])
  return <LanguageContext.Provider value={{ locale, setLocale, t }}>{children}</LanguageContext.Provider>
}
