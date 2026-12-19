type Section = 'playground' | 'exercises'
type Locale = 'en' | 'el'
type ControlAction =
  | 'stop' | 'reset' | 'speed-change' | 'picture-export'
  | 'preview-on' | 'preview-off' | 'grid-on' | 'grid-off'
  | 'canvas-expand' | 'canvas-shrink' | 'editor-expand' | 'editor-shrink'
  | 'undo' | 'redo' | 'command-expand' | 'command-collapse' | 'command-insert'
  | 'command-search' | 'command-search-clear' | 'command-filter' | 'command-show-all'
  | 'panel-code' | 'panel-canvas' | 'panel-guide'
type Action =
  | `${Section}-${ControlAction}`
  | 'playground-new' | 'playground-open' | 'playground-import'
  | 'playground-rename' | 'playground-libraries' | 'playground-import-library'
  | 'playground-library-imported' | 'playground-library-remove'
  | 'playground-library-add' | 'playground-library-replace' | 'playground-library-keep'
  | 'playground-examples' | 'playground-example-select'
  | 'playground-replace-confirm' | 'playground-replace-cancel'
  | 'site-help' | 'site-privacy' | 'site-language' | 'site-home' | 'site-dialog-close'
  | 'playground-run' | 'playground-export'
  | 'exercise-create' | 'exercise-edit' | 'exercise-continue'
  | 'exercise-save' | 'exercise-test' | 'exercise-solve'
  | 'exercise-import' | 'exercise-export'
  | 'exercise-delete' | 'exercise-delete-draft'
  | 'exercise-run' | 'exercise-reset' | 'exercise-export-solution'

interface Count {
  path: string
  title: string
  event: boolean
  no_session?: boolean
}

declare global {
  interface Window {
    goatcounter?: {
      count?: (data: Count) => void
      filter?: () => string | false
    }
  }
}

const pending: Count[] = []
let lastView: string | undefined
let currentLocale: Locale = 'en'

function flush() {
  try {
    const counter = window.goatcounter
    if (!counter?.count) return
    if (counter.filter?.()) {
      pending.length = 0
      return
    }
    while (pending.length) counter.count(pending.shift()!)
  } catch {
    // Analytics failures must never interrupt the playground.
    pending.length = 0
  }
}

export function initializeAnalytics() {
  const script = document.getElementById('goatcounter')
  script?.addEventListener('load', flush, { once: true })
  script?.addEventListener('error', () => { pending.length = 0 }, { once: true })
  flush()
}

function send(data: Count) {
  // Keep memory bounded if analytics is blocked or never finishes loading.
  if (pending.length < 50) pending.push(data)
  flush()
}

export function trackPageView(section: Section, locale: Locale = currentLocale) {
  currentLocale = locale
  const path = `/${locale}/${section}`
  if (path === lastView) return
  lastView = path
  send({
    path,
    title: `${section === 'playground' ? 'Playground' : 'Exercises'} (${locale})`,
    event: false,
  })
}

export function trackEvent(action: Action, locale: Locale = currentLocale) {
  send({ path: `${locale}/${action}`, title: `${action} (${locale})`, event: true, no_session: true })
}

export function trackControl(section: Section, action: ControlAction) {
  trackEvent(`${section}-${action}`)
}
