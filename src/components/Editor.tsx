import { useLanguage } from '../i18n'
import { trackControl } from '../analytics'
import { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import type { Ref } from 'react'
import { Annotation, Compartment, EditorState } from '@codemirror/state'
import { EditorView, keymap, lineNumbers, highlightActiveLineGutter } from '@codemirror/view'
import { bracketMatching, HighlightStyle, indentOnInput, StreamLanguage, syntaxHighlighting } from '@codemirror/language'
import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap } from '@codemirror/autocomplete'
import { defaultKeymap, history, historyKeymap, indentWithTab, isolateHistory, redo, undo } from '@codemirror/commands'
import { tags } from '@lezer/highlight'
import { ArrowDownToLine, ArrowRight, BookOpen, Check, CircleAlert, CornerDownLeft, FilePlus2, FolderOpen, LoaderCircle, Maximize2, Minimize2, Play, Redo2, ShieldCheck, Square, Undo2 } from 'lucide-react'
import { supportedNames } from '../logo/catalog'
import { completeLogo } from '../logo/completions'
import { MAX_SOURCE_LENGTH } from '../logo/protocol'
import type { LogoIssue } from '../logo/protocol'
import type { RunStatus } from '../hooks/useRunner'
import { programSource } from '../logo/libraries'
import type { LogoLibrary } from '../logo/libraries'
import { safeFilename } from '../logo/render'

const externalChange = Annotation.define<boolean>()

const language = StreamLanguage.define({
  token(stream) {
    if (stream.eatSpace()) return null
    if (stream.match(/;.*/)) return 'comment'
    if (stream.match(/["'][^\s[\](){}]*/)) return 'string'
    if (stream.match(/:[\w.-]+/)) return 'variableName'
    if (stream.match(/(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/i)) return 'number'
    if (stream.match(/[a-z][\w.?]*/i)) {
      const word = stream.current().toLowerCase()
      if (['repeat', 'for', 'to', 'end'].includes(word)) return 'keyword'
      return supportedNames.has(word) ? 'standard(variableName)' : 'variableName'
    }
    stream.next()
    return null
  },
  languageData: { commentTokens: { line: ';' }, closeBrackets: { brackets: ['[', '('] } },
})

const highlighting = HighlightStyle.define([
  { tag: tags.comment, color: '#60705a', fontStyle: 'italic' },
  { tag: tags.keyword, color: '#8a5294', fontWeight: '600' },
  { tag: tags.standard(tags.variableName), color: '#2d7058' },
  { tag: tags.string, color: '#a15a35' },
  { tag: tags.number, color: '#8d4f24' },
  { tag: tags.variableName, color: '#3e607f' },
])

export interface EditorHandle {
  insert(text: string): void
  focus(): void
}

interface Props {
  exerciseMode?: boolean
  resultMessage?: string
  ref: Ref<EditorHandle>
  value: string
  libraries: LogoLibrary[]
  title: string
  saveState: 'saving' | 'saved' | 'unavailable'
  onTitleChange(title: string): void
  onNew(): void
  onOpen(): void
  onIdeaBook?(opener: HTMLButtonElement): void
  onSave(): void
  onChange(value: string, newlineAdded?: boolean): void
  onRun(): void
  onStop(): void
  status: RunStatus
  issue: LogoIssue | null
  output: string
}

export function Editor({ ref, exerciseMode = false, resultMessage, value, libraries, title, saveState, onTitleChange, onNew, onOpen, onIdeaBook, onSave, onChange, onRun, onStop, status, issue, output }: Props) {
  const { t } = useLanguage()
  const analyticsSection = exerciseMode ? 'exercises' : 'playground'
  const host = useRef<HTMLDivElement>(null)
  const editor = useRef<EditorView | null>(null)
  const runControl = useRef<HTMLButtonElement>(null)
  const stopControl = useRef<HTMLButtonElement>(null)
  const redoControl = useRef<HTMLButtonElement>(null)
  const nameControl = useRef<HTMLButtonElement>(null)
  const nameInput = useRef<HTMLInputElement>(null)
  const [editingName, setEditingName] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [nameDraft, setNameDraft] = useState('')
  const wasEditingName = useRef(false)
  const escapeNextTab = useRef(false)
  const initial = useRef(value)
  const [localeConfig] = useState(() => new Compartment())
  const runCode = useCallback(() => {
    if (!value.trim()) return
    setExpanded(false)
    onRun()
  }, [onRun, value])
  const callbacks = useRef({ onChange, onRun: runCode })
  const [cursor, setCursor] = useState({ line: 1, column: 1 })
  useEffect(() => {
    if (!expanded) return
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('dialog[open]')) {
        setExpanded(false)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [expanded])
  useEffect(() => {
    if (editingName) {
      nameInput.current?.focus()
      nameInput.current?.select()
    } else if (wasEditingName.current && document.activeElement === document.body) {
      nameControl.current?.focus()
    }
    wasEditingName.current = editingName
  }, [editingName])
  useEffect(() => { callbacks.current = { onChange, onRun: runCode } }, [onChange, runCode])
  useEffect(() => {
    if (!host.current) return
    const view = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: initial.current,
        extensions: [
          lineNumbers(), highlightActiveLineGutter(), history(), bracketMatching(),
          closeBrackets(), indentOnInput(), language, syntaxHighlighting(highlighting),
          localeConfig.of([]),
          keymap.of([
            { key: 'Mod-Enter', run: () => { callbacks.current.onRun(); return true } },
            ...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, ...completionKeymap, indentWithTab,
          ]),
          EditorState.tabSize.of(2),
          EditorView.lineWrapping,
          EditorView.contentAttributes.of({
            'aria-describedby': 'editor-keyboard-help',
            spellcheck: 'false', autocapitalize: 'off', autocorrect: 'off',
          }),
          EditorView.updateListener.of(update => {
            if (update.docChanged && update.transactions.some(transaction => transaction.docChanged && !transaction.annotation(externalChange))) {
              let newlineAdded = false
              update.changes.iterChanges((_fromA, _toA, _fromB, _toB, inserted) => {
                if (inserted.lines > 1) newlineAdded = true
              })
              callbacks.current.onChange(update.state.doc.toString(), newlineAdded)
            }
            if (update.docChanged || update.selectionSet) {
              const position = update.state.selection.main.head
              const line = update.state.doc.lineAt(position)
              setCursor({ line: line.number, column: position - line.from + 1 })
            }
          }),
        ],
      }),
    })
    view.scrollDOM.tabIndex = 0
    view.scrollDOM.setAttribute('role', 'region')
    editor.current = view
    return () => { view.destroy(); editor.current = null }
  }, [localeConfig])
  useEffect(() => {
    const view = editor.current
    if (!view) return
    view.dispatch({ effects: localeConfig.reconfigure([
      EditorView.contentAttributes.of({ 'aria-label': t('Logo code editor') }),
      autocompletion({ override: [context => completeLogo(context, t, libraries)] }),
      EditorState.changeFilter.of(transaction =>
        transaction.newDoc.length + programSource('', libraries).length <= MAX_SOURCE_LENGTH),
    ]) })
    view.scrollDOM.setAttribute('aria-label', t('Scrollable code area'))
  }, [localeConfig, t, libraries])
  useEffect(() => {
    const view = editor.current
    if (view && view.state.doc.toString() !== value) {
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: value },
        annotations: [isolateHistory.of('full'), externalChange.of(true)],
      })
    }
  }, [value])
  useImperativeHandle(ref, () => ({
    insert(text) {
      const view = editor.current
      if (!view) return
      const { from, to } = view.state.selection.main
      const before = from > 0 && view.state.doc.sliceString(from - 1, from) !== '\n' ? '\n' : ''
      const insertion = `${before}${text}\n`
      view.dispatch({ changes: { from, to, insert: insertion }, selection: { anchor: from + insertion.length } })
      view.focus()
    },
    focus() { editor.current?.focus() },
  }), [])

  const messages = {
    ready: t("Ready when you are"),
    running: t("A little turtle magic in progress…"),
    done: resultMessage ?? t("Nicely done. What will you try next?"),
    stopped: t("Taking a breather. Ready to try again?"),
    error: t("Let’s try a little change"),
  }

  const saveLabel = saveState === 'saved' ? t("Saved on this device")
    : saveState === 'saving' ? t("Saving your ideas…") : t("Download to keep your work")
  const finishRename = () => {
    const name = safeFilename(nameDraft.replace(/(?:\.logo)+$/i, ''))
    if (name !== title) onTitleChange(name)
    setEditingName(false)
  }

  return (
    <section className={`panel editor-panel ${expanded ? 'editor-expanded' : ''}`} aria-labelledby="editor-title">
      <header className="panel-header">
        <div className="panel-heading"><span className="panel-step">01</span><h2 id="editor-title">{t("Your code")}</h2></div>
        <div className="icon-actions">
          <span className="language-tag">LOGO</span>
          <button className="icon-button" onClick={() => { trackControl(analyticsSection, expanded ? 'editor-shrink' : 'editor-expand'); setExpanded(!expanded) }}
            aria-label={expanded ? t("Shrink editor") : t("Expand editor")} aria-expanded={expanded}
            title={expanded ? t("Shrink editor") : t("Expand editor")}>
            {expanded ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          </button>
        </div>
      </header>
      <div className="editor-file-bar">
        <div className="editor-file-name">
          <span className={`save-indicator ${saveState}`} role="status" aria-label={saveLabel} title={saveLabel} aria-live="polite">
            {saveState === 'saved' ? <Check size={14} aria-hidden="true" />
              : saveState === 'saving' ? <LoaderCircle size={14} className="saving-spinner" aria-hidden="true" />
              : <ShieldCheck size={14} aria-hidden="true" />}
          </span>
          {exerciseMode ? <span className="exercise-code-title">{t('Your solution')}.logo</span> : editingName ? <span className="file-name-edit">
            <input ref={nameInput} aria-label={t("File name")} aria-describedby="file-extension-help" value={nameDraft} maxLength={80}
              style={{ width: `${Math.max(1, nameDraft.length)}ch` }}
              onChange={event => setNameDraft(event.target.value)} onBlur={finishRename}
              onKeyDown={event => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  finishRename()
                } else if (event.key === 'Escape') {
                  event.preventDefault()
                  setEditingName(false)
                }
              }} />
            <span className="file-extension">.logo</span>
          </span> : <button ref={nameControl} className="file-name-button" aria-label={t("Rename file")} title={t("Rename file")}
            onClick={() => { setNameDraft(safeFilename(title)); setEditingName(true) }}>
            <span>{safeFilename(title)}</span><span className="file-extension">.logo</span>
          </button>}
          <span className="sr-only" id="file-extension-help">{t("Only the file name can be changed. The .logo extension stays the same.")}</span>
        </div>
        <div className="icon-actions"><button className="icon-button" onClick={() => { trackControl(analyticsSection, 'undo'); if (editor.current) undo(editor.current) }} aria-label={t("Undo")} title={t("Undo (⌘/Ctrl Z)")}><Undo2 size={15} /></button><button ref={redoControl} className="icon-button" onClick={() => { trackControl(analyticsSection, 'redo'); if (editor.current) redo(editor.current) }} aria-label={t("Redo")} title={t("Redo")}><Redo2 size={15} /></button></div>
      </div>
      <div className="code-editor" ref={host} onKeyDownCapture={event => {
        if (event.key === 'Escape') {
          escapeNextTab.current = true
        } else if (event.key === 'Tab' && escapeNextTab.current) {
          escapeNextTab.current = false
          event.preventDefault()
          event.stopPropagation()
          const target = event.shiftKey ? redoControl.current
            : !runControl.current?.disabled ? runControl.current
            : !stopControl.current?.disabled ? stopControl.current : redoControl.current
          target?.focus()
        } else if (event.key !== 'Shift') escapeNextTab.current = false
      }} />
      <div className="editor-position"><span>{t('Ln {line}, Col {column}', cursor)}</span><button className="editor-save-button" onClick={onSave}><ArrowDownToLine size={13} />{t("Save code")}</button></div>
      <div className={`output-area ${issue ? 'has-error' : ''}`} role={issue ? 'alert' : 'status'} aria-live={status === 'running' ? 'off' : 'polite'}>
        <div className="output-heading">{issue ? <CircleAlert size={15} /> : status === 'done' ? <Check size={15} /> : <ArrowRight size={15} />}<span>{messages[status]}</span></div>
        {issue && <><strong>{t(issue.message)}</strong><p>{t(issue.hint)}</p></>}
        {output && <pre aria-label={t("Program output")}>{output}</pre>}
        {!issue && !output && <p>{exerciseMode ? t('Finish your program inside the flag cell. Each cell is 40 steps.') : status === 'ready' ? t("Your turtle is listening. Tell it what to draw!") : status === 'done' ? t("Change a number, add a turn, make it yours.") : status === 'running' ? t("You can stop at any time.") : t("Your code and drawing are still here.")}</p>}
      </div>
      <div className="editor-run-bar"><button ref={runControl} className="run-button" onClick={runCode} disabled={status === 'running' || !value.trim()}><Play size={16} fill="currentColor" />{t("Run code")}<CornerDownLeft size={14} /></button><button ref={stopControl} className="stop-button" onClick={onStop} disabled={status !== 'running'}><Square size={12} fill="currentColor" />{t("Stop")}</button></div>
      <div className="keyboard-hint" id="editor-keyboard-help"><kbd>⌘ / Ctrl</kbd> + <kbd>Enter</kbd> {t("to run")}<span className="sr-only">{t("· Esc, then Tab to leave editor")}</span></div>
      {!exerciseMode && <div className="editor-file-actions">
        <button className="text-button" onClick={event => { event.currentTarget.focus(); onNew() }}><FilePlus2 size={14} />{t("New")}</button>
        <button className="text-button" onClick={event => { event.currentTarget.focus(); onOpen() }} aria-label={t("Open Logo file")}><FolderOpen size={14} />{t("Open")}</button>
        {onIdeaBook && <button className="text-button" onClick={event => onIdeaBook(event.currentTarget)}><BookOpen size={14} />{t("Idea book")}</button>}
      </div>}
    </section>
  )
}
