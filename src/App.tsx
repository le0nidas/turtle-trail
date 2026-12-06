import { useCallback, useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { ArrowDownToLine, ArrowRight, BookOpen, Check, ChevronRight, CircleHelp, FilePlus2, FolderOpen, Heart, Leaf, Lightbulb, LockKeyhole, Pencil, ShieldCheck, Sparkles, Upload, X } from 'lucide-react'
import { CommandGuide } from './components/CommandGuide'
import { Dialog } from './components/Dialog'
import { Editor } from './components/Editor'
import type { EditorHandle } from './components/Editor'
import { ProjectPreview } from './components/ProjectPreview'
import { Stage } from './components/Stage'
import { Turtle } from './components/Turtle'
import { useRunner } from './hooks/useRunner'
import { examples } from './logo/catalog'
import { MAX_SOURCE_LENGTH } from './logo/protocol'
import { downloadBlob, safeFilename } from './logo/render'
import { loadWorkspace, saveWorkspace } from './storage'

type DialogName = 'examples' | 'help' | 'privacy' | 'replace' | null
type SaveState = 'saving' | 'saved' | 'unavailable'
interface Project { title: string; code: string }

export default function App() {
  const [initial] = useState(loadWorkspace)
  const [code, setCode] = useState(initial.code)
  const [title, setTitle] = useState(initial.title)
  const [saveState, setSaveState] = useState<SaveState>('saving')
  const [dialog, setDialog] = useState<DialogName>(null)
  const [pending, setPending] = useState<Project | null>(null)
  const [message, setMessage] = useState('')
  const [mobilePanel, setMobilePanel] = useState('code')
  const editor = useRef<EditorHandle>(null)
  const input = useRef<HTMLInputElement>(null)
  const importVersion = useRef(0)
  const { scene, status, issue, output, speed, setSpeed, run, stop, reset } = useRunner()

  useEffect(() => {
    const timeout = setTimeout(() => {
      setSaveState(saveWorkspace({ version: 1, title, code }) ? 'saved' : 'unavailable')
    }, 450)
    const save = () => saveWorkspace({ version: 1, title, code })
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
  }, [title, code])

  useEffect(() => {
    if (!message) return
    const timeout = setTimeout(() => setMessage(''), 6000)
    return () => clearTimeout(timeout)
  }, [message])

  const updateCode = useCallback((value: string) => {
    setCode(value)
    setSaveState('saving')
  }, [])

  const openDialog = (name: DialogName, opener: HTMLButtonElement) => {
    // Safari does not focus buttons on pointer clicks, so record a real focus target.
    opener.focus()
    setDialog(name)
  }

  const runCode = () => {
    if (!code.trim()) return
    run(code)
  }

  const exportCode = () => {
    downloadBlob(new Blob([code], { type: 'text/plain;charset=utf-8' }), `${safeFilename(title)}.logo`)
    setMessage('Your code is downloaded. Open the .logo file here any time.')
  }

  const openProject = (project: Project) => {
    reset()
    updateCode(project.code)
    setTitle(project.title)
    setDialog(null)
    setPending(null)
    setMobilePanel('code')
    setMessage('A fresh adventure! Press Run code when you’re ready.')
  }

  const requestProject = (project: Project) => {
    if (code.trim() && !examples.some(example => example.code === code)) {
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
      setMessage('That file is a little too big. Choose a Logo text file under 40,000 characters.')
      return
    }
    try {
      const text = await file.text()
      if (importVersion.current !== version) return
      if (text.length > MAX_SOURCE_LENGTH || text.includes('\0')) {
        setMessage('Choose a plain-text Logo file with fewer than 40,000 characters.')
        return
      }
      requestProject({ title: file.name.replace(/\.[^.]+$/, '').slice(0, 80), code: text })
    } catch {
      setMessage('That file could not be opened. Your current code is safe. Try another text file.')
    }
  }

  return (
    <>
      <a className="skip-link" href="#playground">Skip to playground</a>
      <header className="site-header">
        <a className="brand" href="./" aria-label="Turtle Trail home"><span className="brand-icon"><Turtle /></span><span>turtle<span className="brand-light">trail</span><i /></span></a>
        <nav className="main-nav" aria-label="Main navigation">
          <button className="nav-active" aria-current="page" onClick={() => document.getElementById('playground')?.scrollIntoView({ behavior: 'smooth' })}><span className="nav-dot" />Playground</button>
          <button onClick={event => openDialog('examples', event.currentTarget)}><BookOpen size={16} />Idea book</button>
        </nav>
        <button className="help-button" aria-label="A little help" onClick={event => openDialog('help', event.currentTarget)}><CircleHelp size={17} /><span>A little help</span></button>
      </header>
      <main>
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-copy"><div className="eyebrow"><span />A LITTLE CODE. A LOT OF POSSIBILITY.</div><h1 id="hero-title">Small steps.<br /><span>Wonderful things.</span><svg viewBox="0 0 46 45" aria-hidden="true"><path d="m22 3 3 13 13-7-9 12 13 4-14 3 4 13-10-10-8 11 2-14-13-2 13-5L8 10l12 7Z" /></svg></h1><p>Meet your turtle. Give it a few instructions.<br className="hero-break" /> See where your imagination takes you.</p></div>
          <div className="hero-art" aria-hidden="true">
            <svg viewBox="0 0 480 155" fill="none"><path className="doodle-trail" d="M6 120c43-64 61 33 108-14s24-79 79-67 55 113 118 72 27-53 81-50" /><g className="doodle-square" transform="rotate(-12 86 62)"><path d="M63 39h47v47H63z" /><path d="m61 44 3-6 6 1" /></g><path className="doodle-star" d="m240 14 10 35-30-22h38l-31 22Z" /><g className="doodle-flower" transform="translate(363 82)">{Array.from({ length: 9 }, (_, index) => <rect key={index} x="0" y="-25" width="25" height="25" transform={`rotate(${index * 40})`} />)}</g><path className="doodle-arrow" d="m410 89 23 14-6-18m6 18-22 2" /></svg>
            <span className="doodle-caption">a few turns can change everything</span>
          </div>
          <div className="hero-note"><span className="note-sparkle">✳</span><span>No right answers.<br />Just your next idea.</span></div>
        </section>

        <div className="workspace-heading" id="playground">
          <div className="project-title"><label><span className="sr-only">Project name</span><input aria-label="Project name" value={title} maxLength={80} placeholder="Untitled adventure" onChange={event => { setTitle(event.target.value); setSaveState('saving') }} /></label><Pencil size={13} /><span className={`save-indicator ${saveState}`} title="Browser saves stay on this device. Download your code for a backup." aria-live="polite">{saveState === 'saved' ? <Check size={13} /> : saveState === 'unavailable' ? <ShieldCheck size={13} /> : <span className="saving-dot" />}{saveState === 'saved' ? 'Saved on this device' : saveState === 'unavailable' ? 'Download to keep your work' : 'Saving your ideas…'}</span></div>
          <div className="project-actions"><button className="text-button new-project-button" onClick={() => requestProject({ title: 'A brand new adventure', code: '; What will your turtle make today?\n\n' })}><FilePlus2 size={15} />New</button><button className="icon-button import-button" onClick={() => input.current?.click()} aria-label="Open Logo file" title="Open a .logo file"><FolderOpen size={18} /></button><button className="save-project-button" onClick={exportCode}><ArrowDownToLine size={15} />Save code</button><input type="file" ref={input} onChange={importFile} accept=".logo,.txt,text/plain" hidden aria-label="Logo file" /></div>
        </div>

        <nav className="mobile-tabs" aria-label="Playground areas">{[{ id: 'code', name: 'Your code' }, { id: 'canvas', name: 'Canvas' }, { id: 'guide', name: 'Commands' }].map(panel => <button key={panel.id} aria-pressed={mobilePanel === panel.id} onClick={() => setMobilePanel(panel.id)}>{panel.name}{panel.id === 'canvas' && status === 'running' && <span className="live-dot drawing" />}</button>)}</nav>
        <div className={`workspace show-${mobilePanel}`}>
          <Editor ref={editor} value={code} onChange={updateCode} onRun={runCode} onStop={stop} status={status} issue={issue} output={output} />
          <Stage scene={scene} status={status} title={title} speed={speed} onSpeed={setSpeed} onReset={reset} onMessage={setMessage} />
          <CommandGuide onInsert={example => { editor.current?.insert(example); setMobilePanel('code'); setMessage('Example added at your cursor. Change it, then give it a run!') }} />
        </div>

        <div className="playground-footnote"><span><Lightbulb size={15} /><strong>A little nudge:</strong> Try changing <code>120</code> to <code>180</code>. What do you think will happen?</span><span><LockKeyhole size={12} />Just you, your turtle, and your ideas.</span></div>
        <section className="inspiration" aria-labelledby="inspiration-title">
          <div className="section-heading"><div><div className="eyebrow">EVERY ADVENTURE STARTS SOMEWHERE</div><h2 id="inspiration-title">A little inspiration</h2><p>Borrow an idea. Change a number. Make it yours.</p></div><button className="text-button browse-button" onClick={event => openDialog('examples', event.currentTarget)}>Open the idea book <ArrowRight size={16} /></button></div>
          <div className="project-gallery">{examples.slice(1, 6).map(example => <button className={`project-card preview-${example.color}`} key={example.id} onClick={() => requestProject({ title: example.name, code: example.code })}><div className="project-preview"><ProjectPreview id={example.id} /><span className="project-level">{example.level}</span><span className="project-open"><ArrowRight size={16} /></span></div><div className="project-card-title">{example.name}<ChevronRight size={15} /></div><p>{example.description}</p></button>)}</div>
        </section>
        <div className="encouragement"><Leaf size={19} /><span>Every great idea starts with <code>forward</code>.</span><span className="encouragement-divider" /><span>Go on. See what happens.</span></div>
      </main>
      <footer className="site-footer"><span className="footer-brand"><Turtle />Made for curious minds.</span><span>Built with Logo. Powered by imagination.</span><button onClick={event => openDialog('privacy', event.currentTarget)}>A safe little space <Heart size={13} /></button></footer>
      {message && <div className="toast" role="status"><Check size={17} /><span>{message}</span><button onClick={() => setMessage('')} aria-label="Dismiss message"><X size={16} /></button></div>}

      {dialog === 'examples' && <Dialog title="Your next little adventure" onClose={() => setDialog(null)} wide><p className="dialog-intro">A starting point, not a finish line. Open a recipe, press Run code, and make it your own.</p><div className="example-grid">{examples.map(example => <button key={example.id} className={`example-option preview-${example.color}`} onClick={() => requestProject({ title: example.name, code: example.code })}><div className="example-art"><ProjectPreview id={example.id} /></div><div><span className="example-level">{example.level}</span><h3>{example.name}</h3><p>{example.description}</p><span className="example-link">Try this idea <ArrowRight size={14} /></span></div></button>)}</div></Dialog>}
      {dialog === 'help' && <Dialog title="Say hello to your turtle" onClose={() => setDialog(null)}><div className="help-intro"><span><Turtle /></span><p>Your turtle has a pen and a very good imagination. It just needs a little direction from you.</p></div><ol className="help-steps"><li><span>1</span><div><h3>Give it a little instruction</h3><p>Type <code>forward 100</code> to move 100 steps. Add <code>right 90</code> for a quarter turn. Each instruction can go on a new line.</p></div></li><li><span>2</span><div><h3>Watch your idea come to life</h3><p>Press <strong>Run code</strong> or ⌘/Ctrl + Enter. Every run starts fresh. Slow it down to watch, or press Stop any time. The turtle wraps around when it reaches an edge.</p></div></li><li><span>3</span><div><h3>Explore. Change. Repeat.</h3><p>Find a word in <strong>Turtle talk</strong>, insert an example, or try the idea book. Use <code>; a note</code> for comments. Numbers and turns are yours to play with.</p></div></li><li><span>4</span><div><h3>Keep what you create</h3><p>Your code saves in this browser. Use <strong>Save code</strong> for a file you can open on another computer, or <strong>Save picture</strong> for your artwork.</p></div></li></ol><div className="help-bottom"><Sparkles size={18} /><p>There’s no wrong way to be curious.</p></div><button className="primary-button" onClick={() => { setDialog(null); editor.current?.focus() }}>Let’s make something <ArrowRight size={16} /></button></Dialog>}
      {dialog === 'privacy' && <Dialog title="A safe little space" onClose={() => setDialog(null)}><div className="privacy-icon"><ShieldCheck size={30} /></div><p className="dialog-intro">No accounts, ads, analytics, or third-party scripts. Your programs run on your own computer, inside your browser.</p><div className="privacy-details"><h3>Your ideas stay yours</h3><p>The current code and project name are saved only in this browser on this device. Other people using the same browser profile can see them. Clearing browser data can remove them.</p><h3>Take a copy with you</h3><p>Download a .logo file to keep your code or move it to another computer. Nothing is uploaded when you open or save a program.</p><h3>A little credit</h3><p>Logo execution uses Joshua Bell’s Apache-2.0 jslogo interpreter. CodeMirror is MIT licensed. This is an independent learning playground.</p></div><button className="primary-button" onClick={() => setDialog(null)}>Back to creating <ArrowRight size={16} /></button></Dialog>}
      {dialog === 'replace' && pending && <Dialog title="Start a new adventure?" onClose={() => { setDialog(null); setPending(null) }}><p className="dialog-intro">Opening “{pending.title}” replaces the code in your editor. Download your current code first if you want to keep a copy. You can also use Undo after opening.</p><div className="replace-actions"><button className="secondary-button" onClick={() => { exportCode(); openProject(pending) }}><Upload size={16} />Download & open</button><button className="primary-button" onClick={() => openProject(pending)}>Open without downloading <ArrowRight size={16} /></button><button className="text-button" onClick={() => { setDialog(null); setPending(null) }}>Keep editing</button></div></Dialog>}
    </>
  )
}
