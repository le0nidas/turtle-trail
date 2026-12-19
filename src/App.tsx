import { useLanguage } from './i18n'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { ArrowRight, Check, CircleHelp, Flag, Heart, LibraryBig, LockKeyhole, ShieldCheck, Sparkles, Upload, X } from 'lucide-react'
import { CommandGuide } from './components/CommandGuide'
import { Dialog } from './components/Dialog'
import { Editor } from './components/Editor'
import type { EditorHandle } from './components/Editor'
import { ProjectPreview } from './components/ProjectPreview'
import { LibraryPicker } from './components/LibraryPicker'
import { Stage } from './components/Stage'
import { Turtle } from './components/Turtle'
import { useRunner } from './hooks/useRunner'
import { useDrawingPreview } from './hooks/useDrawingPreview'
import { examples } from './logo/catalog'
import { MAX_SOURCE_LENGTH } from './logo/protocol'
import { downloadBlob, safeFilename } from './logo/render'
import { loadWorkspace, saveWorkspace } from './storage'
import { isLogoLibrary, programSource, withLibraries } from './logo/libraries'
import type { LogoLibrary } from './logo/libraries'
import { Exercises } from './exercises/Exercises'
import { trackControl, trackEvent, trackPageView } from './analytics'

type DialogName = 'examples' | 'libraries' | 'help' | 'privacy' | 'replace' | null
type SaveState = 'saving' | 'saved' | 'unavailable'
interface Project { title: string; code: string }

export default function App() {
  const { locale, setLocale, t } = useLanguage()
  const [initial] = useState(loadWorkspace)
  const [code, setCode] = useState(initial.code)
  const [libraries, setLibraries] = useState<LogoLibrary[]>(() => initial.libraries ?? [])
  const [title, setTitle] = useState(initial.title)
  const [saveState, setSaveState] = useState<SaveState>('saving')
  const [dialog, setDialog] = useState<DialogName>(null)
  const [pending, setPending] = useState<Project | null>(null)
  const [message, setMessage] = useState('')
  const [mobilePanel, setMobilePanel] = useState('code')
  const [exerciseMode, setExerciseMode] = useState(false)
  useEffect(() => { trackPageView(exerciseMode ? 'exercises' : 'playground', locale) }, [exerciseMode, locale])
  const editor = useRef<EditorHandle>(null)
  const input = useRef<HTMLInputElement>(null)
  const libraryInput = useRef<HTMLInputElement>(null)
  const importVersion = useRef(0)
  const libraryImportVersion = useRef(0)
  const workspace = useRef({ code, libraries })
  useEffect(() => { workspace.current = { code, libraries } }, [code, libraries])
  const { scene, status, issue, output, speed, setSpeed, run, stop: stopRunner, reset: resetRunner } = useRunner()
  const { enabled: previewEnabled, toggle: togglePreview, request: requestPreview, clear: clearPreview, scene: previewScene } = useDrawingPreview()
  const stop = () => { clearPreview(); stopRunner() }
  const reset = () => { clearPreview(); resetRunner() }
  const showPlayground = () => {
    setExerciseMode(false)
    document.getElementById('playground')?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    const timeout = setTimeout(() => {
      setSaveState(saveWorkspace({ version: 1, title, code, libraries }) ? 'saved' : 'unavailable')
    }, 450)
    const save = () => saveWorkspace({ version: 1, title, code, libraries })
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (!save()) { event.preventDefault(); event.returnValue = '' }
    }
    window.addEventListener('beforeunload', beforeUnload)
    window.addEventListener('pagehide', save)
    return () => {
      clearTimeout(timeout)
      window.removeEventListener('beforeunload', beforeUnload)
      window.removeEventListener('pagehide', save)
    }
  }, [title, code, libraries])

  useEffect(() => {
    if (!message) return
    const timeout = setTimeout(() => setMessage(''), 6000)
    return () => clearTimeout(timeout)
  }, [message])

  const updateCode = useCallback((value: string, newlineAdded = false) => {
    setCode(value)
    setSaveState('saving')
    if (newlineAdded) requestPreview(value, workspace.current.libraries)
  }, [requestPreview])

  const openDialog = (name: DialogName, opener: HTMLButtonElement) => {
    if (name === 'libraries') trackEvent('playground-libraries')
    if (name === 'examples') trackEvent('playground-examples')
    if (name === 'help') trackEvent('site-help')
    if (name === 'privacy') trackEvent('site-privacy')
    // Safari does not focus buttons on pointer clicks, so record a real focus target.
    opener.focus()
    setDialog(name)
  }

  const attachLibraries = (imported: readonly LogoLibrary[]): string | null => {
    if (!imported.every(isLogoLibrary)) {
      return t("Choose a plain-text Logo file with fewer than 40,000 characters.")
    }
    const next = withLibraries(workspace.current.libraries, imported)
    if (programSource(workspace.current.code, next).length > MAX_SOURCE_LENGTH) {
      return t("Your code and libraries together must stay under 40,000 characters.")
    }
    libraryImportVersion.current++
    setLibraries(next)
    requestPreview(workspace.current.code, next)
    setSaveState('saving')
    trackEvent('playground-library-imported')
    return null
  }

  const importLibraries = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    if (!files.length) return
    const version = ++libraryImportVersion.current
    if (files.some(file => file.size > MAX_SOURCE_LENGTH * 4)) {
      setMessage(t("That file is a little too big. Choose a Logo text file under 40,000 characters."))
      return
    }
    try {
      const imported = await Promise.all(files.map(async file => ({ name: file.name, code: await file.text() })))
      if (version !== libraryImportVersion.current) return
      const error = attachLibraries(imported)
      setMessage(error ?? t("Libraries imported. Their functions are ready to use."))
    } catch {
      if (version !== libraryImportVersion.current) return
      setMessage(t("That file could not be opened. Your current code is safe. Try another text file."))
    }
  }

  const removeLibrary = (name: string) => {
    trackEvent('playground-library-remove')
    libraryImportVersion.current++
    const next = workspace.current.libraries.filter(library => library.name !== name)
    setLibraries(next)
    requestPreview(workspace.current.code, next)
    setSaveState('saving')
  }

  const runCode = () => {
    if (!code.trim()) return
    trackEvent('playground-run')
    clearPreview()
    run(code, libraries)
  }

  const exportCode = () => {
    trackEvent('playground-export')
    downloadBlob(new Blob([programSource(code, libraries)], { type: 'text/plain;charset=utf-8' }), `${safeFilename(title)}.logo`)
    setMessage(t("Your code is downloaded. Open the .logo file here any time."))
  }

  const openProject = (project: Project) => {
    setExerciseMode(false)
    importVersion.current++
    libraryImportVersion.current++
    reset()
    setLibraries([])
    updateCode(project.code)
    setTitle(project.title)
    setDialog(null)
    setPending(null)
    setMobilePanel('code')
    setMessage(t("A fresh adventure! Press Run code when you’re ready."))
  }

  const requestProject = (project: Project) => {
    if (libraries.length || code.trim()) {
      setPending(project)
      setDialog('replace')
    } else openProject(project)
  }

  const importFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const version = ++importVersion.current
    if (file.size > MAX_SOURCE_LENGTH * 4) {
      setMessage(t("That file is a little too big. Choose a Logo text file under 40,000 characters."))
      return
    }
    try {
      const text = await file.text()
      if (importVersion.current !== version) return
      if (text.length > MAX_SOURCE_LENGTH || text.includes('\0')) {
        setMessage(t("Choose a plain-text Logo file with fewer than 40,000 characters."))
        return
      }
      trackEvent('playground-import')
      requestProject({ title: file.name.replace(/\.[^.]+$/, '').slice(0, 80), code: text })
    } catch {
      setMessage(t("That file could not be opened. Your current code is safe. Try another text file."))
    }
  }

  return (
    <>
      <a className="skip-link" href={exerciseMode ? '#exercises' : '#playground'}>{exerciseMode ? t('Skip to exercises') : t("Skip to playground")}</a>
      <header className="site-header">
        <a className="brand" href="./" onClick={() => trackEvent('site-home')} aria-label={t("Turtle Trail home")}><span className="brand-icon"><Turtle /></span><span>turtle<span className="brand-light">trail</span><i /></span></a>
        <nav className="main-nav" aria-label={t("Main navigation")}>
          <button className={!exerciseMode ? 'nav-active' : ''} aria-current={!exerciseMode ? 'page' : undefined} onClick={showPlayground}><span className="nav-dot" />{t("Playground")}</button>
          <button className={exerciseMode ? 'nav-active' : ''} aria-current={exerciseMode ? 'page' : undefined} onClick={() => {
            if (status === 'running') stop()
            clearPreview()
            setExerciseMode(true)
          }}><Flag size={16} />{t('Exercises')}</button>
        </nav>
        <div className="header-actions">
          <label className="language-picker"><span className="sr-only">{t('Language')}</span><select aria-label={t('Language')} value={locale} onChange={event => {
            const next = event.target.value === 'el' ? 'el' : 'en'
            trackEvent('site-language', next)
            setLocale(next)
          }}><option value="en" lang="en">English</option><option value="el" lang="el">Ελληνικά</option></select></label>
          <button className="help-button" aria-label={t("A little help")} onClick={event => openDialog('help', event.currentTarget)}><CircleHelp size={17} /><span>{t("A little help")}</span></button>
        </div>
      </header>
      <main>
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-copy"><div className="eyebrow"><span />{t("A LITTLE CODE. A LOT OF POSSIBILITY.")}</div><h1 id="hero-title">{t("Small steps.")}<br /><span>{t("Wonderful things.")}</span><svg viewBox="0 0 46 45" aria-hidden="true"><path d="m22 3 3 13 13-7-9 12 13 4-14 3 4 13-10-10-8 11 2-14-13-2 13-5L8 10l12 7Z" /></svg></h1><p>{t("Meet your turtle. Give it a few instructions.")}<br className="hero-break" /> {t("See where your imagination takes you.")}</p></div>
          <div className="hero-art" aria-hidden="true">
            <svg viewBox="0 0 480 155" fill="none"><path className="doodle-trail" d="M6 120c43-64 61 33 108-14s24-79 79-67 55 113 118 72 27-53 81-50" /><g className="doodle-square" transform="rotate(-12 86 62)"><path d="M63 39h47v47H63z" /><path d="m61 44 3-6 6 1" /></g><path className="doodle-star" d="m240 14 10 35-30-22h38l-31 22Z" /><g className="doodle-flower" transform="translate(363 82)">{Array.from({ length: 9 }, (_, index) => <rect key={index} x="0" y="-25" width="25" height="25" transform={`rotate(${index * 40})`} />)}</g><path className="doodle-arrow" d="m410 89 23 14-6-18m6 18-22 2" /></svg>
            <span className="doodle-caption">{t("a few turns can change everything")}</span>
          </div>
          <div className="hero-note"><span className="note-sparkle">✳</span><span>{t("No right answers.")}<br />{t("Just your next idea.")}</span></div>
        </section>

        {exerciseMode ? <Exercises onMessage={setMessage} /> : <>
        <input type="file" ref={input} onChange={importFile} accept=".logo,.txt,text/plain" hidden aria-label={t("Logo file")} />
        <section className="library-bar" id="playground" aria-label={t("Logo libraries")}>
          <div className="library-heading">
            <button className="text-button" onClick={() => { trackEvent('playground-import-library'); libraryInput.current?.click() }}><Upload size={15} />{t("Import library")}</button>
            <span>{t("Import .logo functions without changing your code.")}</span>
            <input type="file" ref={libraryInput} onChange={importLibraries} accept=".logo,.txt,text/plain" multiple hidden aria-label={t("Logo library files")} />
            <button className="text-button library-browse-button" onClick={event => openDialog('libraries', event.currentTarget)}><LibraryBig size={16} />{t("Libraries")}</button>
          </div>
          {libraries.length > 0 && <ul className="library-list">{libraries.map(library =>
            <li key={library.name}><span title={library.name}>{library.name}</span><button className="icon-button" onClick={() => removeLibrary(library.name)} aria-label={t('Remove library {name}', { name: library.name })}><X size={14} /></button></li>,
          )}</ul>}
          {libraries.length > 0 && <p>{t("Libraries contain to … end definitions and comments only. Later libraries win; your own definitions override them.")}</p>}
        </section>

        <nav className="mobile-tabs" aria-label={t("Playground areas")}>{([{ id: 'code', name: t("Your code") }, { id: 'canvas', name: t("Canvas") }, { id: 'guide', name: t("Commands") }] as const).map(panel => <button key={panel.id} aria-pressed={mobilePanel === panel.id} onClick={() => { trackControl('playground', `panel-${panel.id}`); setMobilePanel(panel.id) }}>{panel.name}{panel.id === 'canvas' && status === 'running' && <span className="live-dot drawing" />}</button>)}</nav>
        <div className={`workspace show-${mobilePanel}`}>
          <Editor ref={editor} value={code} libraries={libraries} title={title} saveState={saveState}
            onTitleChange={value => { trackEvent('playground-rename'); setTitle(value); setSaveState('saving') }}
            onNew={() => { trackEvent('playground-new'); requestProject({ title: 'my-drawing', code: t("; What will your turtle make today?\n\n") }) }}
            onOpen={() => { trackEvent('playground-open'); input.current?.click() }} onSave={exportCode}
            onIdeaBook={opener => openDialog('examples', opener)}
            onChange={updateCode} onRun={runCode} onStop={() => { trackControl('playground', 'stop'); stop() }} status={status} issue={issue} output={output} />
          <Stage scene={scene} previewScene={previewScene} previewEnabled={previewEnabled} onPreview={() => togglePreview(code, libraries)}
            status={status} title={title} speed={speed} onSpeed={setSpeed} onReset={() => { trackControl('playground', 'reset'); reset() }} onMessage={setMessage} />
          <CommandGuide onInsert={example => { editor.current?.insert(example); setMobilePanel('code'); setMessage(t("Example added at your cursor. Change it, then give it a run!")) }} />
        </div>

        <div className="playground-footnote"><LockKeyhole size={12} />{t("Just you, your turtle, and your ideas.")}</div>
        </>}
      </main>
      <footer className="site-footer"><span className="footer-brand"><Turtle />{t("Made for curious minds.")}</span><span>{t("Built with Logo. Powered by imagination.")}</span><button onClick={event => openDialog('privacy', event.currentTarget)}>{t("A safe little space")} <Heart size={13} /></button></footer>
      {message && <div className="toast" role="status"><Check size={17} /><span>{message}</span><button onClick={() => setMessage('')} aria-label={t("Dismiss message")}><X size={16} /></button></div>}
      {dialog === 'libraries' && <LibraryPicker libraries={libraries} onImport={library => attachLibraries([library])} onClose={() => setDialog(null)} />}

      {dialog === 'examples' && <Dialog title={t("Your next little adventure")} onClose={() => setDialog(null)} wide><p className="dialog-intro">{t("A starting point, not a finish line. Open a recipe, press Run code, and make it your own.")}</p><div className="example-grid">{examples.map(example => <button key={example.id} className={`example-option preview-${example.color}`} onClick={() => {
        trackEvent('playground-example-select')
        requestProject({ title: t(example.name), code: example.code })
      }}><div className="example-art"><ProjectPreview id={example.id} /></div><div><span className="example-level">{t(example.level)}</span><h3>{t(example.name)}</h3><p>{t(example.description)}</p><span className="example-link">{t("Try this idea")} <ArrowRight size={14} /></span></div></button>)}</div></Dialog>}
      {dialog === 'help' && <Dialog title={t("Say hello to your turtle")} onClose={() => setDialog(null)}><div className="help-intro"><span><Turtle /></span><p>{t("Your turtle has a pen and a very good imagination. It just needs a little direction from you.")}</p></div><ol className="help-steps"><li><span>1</span><div><h3>{t("Give it a little instruction")}</h3><p>{t("Type")} <code>forward 100</code> {t("to move 100 steps. Add")} <code>right 90</code> {t("for a quarter turn. Each instruction can go on a new line.")}</p></div></li><li><span>2</span><div><h3>{t("Watch your idea come to life")}</h3><p>{t("Press")} <strong>{t("Run code")}</strong> {t("or ⌘/Ctrl + Enter. Every run starts fresh. Slow it down to watch, or press Stop any time. The turtle wraps around when it reaches an edge.")}</p></div></li><li><span>3</span><div><h3>{t("Explore. Change. Repeat.")}</h3><p>{t("Find a word in")} <strong>{t("Turtle talk")}</strong>{t(", insert an example, or try the idea book. Use")} <code>{t("; a note")}</code> {t("for comments. Numbers and turns are yours to play with.")}</p></div></li><li><span>4</span><div><h3>{t("Keep what you create")}</h3><p>{t("Your code saves in this browser. Use")} <strong>{t("Save code")}</strong> {t("for a file you can open on another computer, or")} <strong>{t("Save picture")}</strong> {t("for your artwork.")}</p></div></li></ol><div className="help-bottom"><Sparkles size={18} /><p>{t("There’s no wrong way to be curious.")}</p></div><button className="primary-button" onClick={() => { setDialog(null); editor.current?.focus() }}>{t("Let’s make something")} <ArrowRight size={16} /></button></Dialog>}
      {dialog === 'privacy' && <Dialog title={t("A safe little space")} onClose={() => setDialog(null)}><div className="privacy-icon"><ShieldCheck size={30} /></div><p className="dialog-intro">{t("No accounts or ads. We use GoatCounter, a third-party, cookie-free analytics service, to measure site visits and selected feature interactions, without sending your code or exercise content. Your programs run on your own computer, inside your browser.")}</p><div className="privacy-details"><h3>{t("Your ideas stay yours")}</h3><p>{t("The current code, project name, and language preference are saved only in this browser on this device. Other people using the same browser profile can see them. Clearing browser data can remove them.")}</p><h3>{t("Take a copy with you")}</h3><p>{t("Download a .logo file to keep your code or move it to another computer. Nothing is uploaded when you open or save a program.")}</p><h3>{t("A little credit")}</h3><p>{t("Logo execution uses Joshua Bell’s Apache-2.0 jslogo interpreter. CodeMirror is MIT licensed. This is an independent learning playground.")}</p></div><button className="primary-button" onClick={() => setDialog(null)}>{t("Back to creating")} <ArrowRight size={16} /></button></Dialog>}
      {dialog === 'replace' && pending && <Dialog title={t("Start a new adventure?")} onClose={() => { trackEvent('playground-replace-cancel'); setDialog(null); setPending(null) }}><p className="dialog-intro">{t("Your current work will be lost if you continue. The code in your editor will be replaced and any attached libraries will be removed.")}</p><div className="replace-actions"><button className="primary-button" onClick={() => {
        trackEvent('playground-replace-confirm')
        openProject(pending)
      }}>{t("Continue")} <ArrowRight size={16} /></button><button className="text-button" onClick={() => { trackEvent('playground-replace-cancel'); setDialog(null); setPending(null) }}>{t("Keep editing")}</button></div></Dialog>}
    </>
  )
}
