import { useState } from 'react'
import { trackEvent } from '../analytics'
import { Check, LibraryBig, Plus } from 'lucide-react'
import { useLanguage } from '../i18n'
import { readyLibraries } from '../logo/libraryCatalog'
import type { LogoLibrary } from '../logo/libraries'
import { Dialog } from './Dialog'

interface Props {
  libraries: LogoLibrary[]
  onImport(library: LogoLibrary): string | null
  onClose(): void
}

export function LibraryPicker({ libraries, onImport, onClose }: Props) {
  const { t } = useLanguage()
  const [error, setError] = useState<string | null>(null)
  const [replacement, setReplacement] = useState<string | null>(null)
  return (
    <Dialog title={t('Ready-to-use libraries')} onClose={onClose}>
      <p className="dialog-intro">{t('Import a library to use its functions without changing or running your code.')}</p>
      <div className="library-catalog">
        {readyLibraries.map(library => {
          const existing = libraries.find(item => item.name === library.name)
          const added = existing?.code === library.code
          const add = () => {
            trackEvent(existing ? 'playground-library-replace' : 'playground-library-add')
            setError(onImport({ name: library.name, code: library.code }))
            setReplacement(null)
          }
          return (
            <article className="library-catalog-card" key={library.id}>
              <div className="library-catalog-title"><LibraryBig size={20} /><h3>{t(library.title)}</h3><code>{library.name}</code></div>
              <p>{t(library.description)}</p>
              <p>{t('Try these commands after importing:')}</p>
              <ul className="library-functions">{library.procedures.map(procedure =>
                <li key={procedure.name}><code>{procedure.example}</code></li>,
              )}</ul>
              {replacement === library.name ? <div className="library-replacement">
                <p>{t('A library named {name} is already attached. Replace it with this version?', { name: library.name })}</p>
                <div className="library-catalog-actions">
                  <button className="primary-button" onClick={add}>{t('Replace library')}</button>
                  <button className="text-button" onClick={() => { trackEvent('playground-library-keep'); setReplacement(null) }}>{t('Keep existing')}</button>
                </div>
              </div> : <div className="library-catalog-actions">
                <button className="primary-button" disabled={added} onClick={() => {
                  if (existing) setReplacement(library.name)
                  else add()
                }}>
                  {added ? <Check size={15} /> : <Plus size={15} />}
                  {added ? t('Imported') : t('Import {name}', { name: library.name })}
                </button>
                {added && <span role="status">{t('Ready to use in your code.')}</span>}
              </div>}
            </article>
          )
        })}
      </div>
      {error && <p className="library-import-error" role="alert">{error}</p>}
    </Dialog>
  )
}
