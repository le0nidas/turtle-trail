import { useLanguage } from '../i18n'
import { trackEvent } from '../analytics'
import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'

export function Dialog({ title, onClose, children, wide = false }: { title: string; onClose(): void; children: ReactNode; wide?: boolean }) {
  const { t } = useLanguage()
  const dialog = useRef<HTMLDialogElement>(null)
  const close = () => { trackEvent('site-dialog-close'); onClose() }
  useEffect(() => {
    const element = dialog.current
    const previous = document.activeElement as HTMLElement | null
    element?.showModal()
    return () => { element?.close(); previous?.focus() }
  }, [])
  return (
    <dialog className={`dialog ${wide ? 'dialog-wide' : ''}`} ref={dialog} aria-labelledby="dialog-title" onCancel={event => { event.preventDefault(); close() }} onClick={event => { if (event.target === event.currentTarget) close() }}>
      <div className="dialog-header"><h2 id="dialog-title">{title}</h2><button className="icon-button" onClick={close} aria-label={t("Close dialog")} autoFocus><X size={21} /></button></div>
      {children}
    </dialog>
  )
}
