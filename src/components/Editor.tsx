import { useLanguage } from '../i18n'
import type { Translate } from '../i18n'
import { useEffect, useImperativeHandle, useRef, useState } from 'react'
import type { Ref } from 'react'
import { Compartment, EditorState } from '@codemirror/state'
import { EditorView, keymap, lineNumbers, highlightActiveLineGutter } from '@codemirror/view'
import { bracketMatching, HighlightStyle, indentOnInput, StreamLanguage, syntaxHighlighting } from '@codemirror/language'
import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap } from '@codemirror/autocomplete'
import type { CompletionContext } from '@codemirror/autocomplete'
import { defaultKeymap, history, historyKeymap, indentWithTab, isolateHistory, redo, undo } from '@codemirror/commands'
import { tags } from '@lezer/highlight'
import { ArrowRight, Check, CircleAlert, CornerDownLeft, Play, Redo2, Square, Undo2 } from 'lucide-react'
import { commands, supportedNames } from '../logo/catalog'
import { MAX_SOURCE_LENGTH } from '../logo/protocol'
import type { LogoIssue } from '../logo/protocol'
import type { RunStatus } from '../hooks/useRunner'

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

function complete(context: CompletionContext, t: Translate) {
  const word = context.matchBefore(/[\w.]*/)
  if (!word || (!context.explicit && word.from === word.to)) return null
  return {
    from: word.from,
    options: [
      ...commands.flatMap(command => [command.name, ...command.aliases].map(label => ({
        label, type: 'function', detail: t(command.syntax), info: t(command.description),
      }))),
      { label: 'end', type: 'keyword', info: t('Finish a new command recipe.') },
    ],
  }
}

export interface EditorHandle {
  insert(text: string): void
  focus(): void
}

interface Props {
  ref: Ref<EditorHandle>
  value: string
  onChange(value: string): void
  onRun(): void
  onStop(): void
  status: RunStatus
  issue: LogoIssue | null
  output: string
}

export function Editor({ ref, value, onChange, onRun, onStop, status, issue, output }: Props) {
  const { t } = useLanguage()
  const host = useRef<HTMLDivElement>(null)
  const editor = useRef<EditorView | null>(null)
  const runControl = useRef<HTMLButtonElement>(null)
  const stopControl = useRef<HTMLButtonElement>(null)
  const redoControl = useRef<HTMLButtonElement>(null)
  const escapeNextTab = useRef(false)
  const initial = useRef(value)
  const [localeConfig] = useState(() => new Compartment())
  const callbacks = useRef({ onChange, onRun })
  const [cursor, setCursor] = useState({ line: 1, column: 1 })
  useEffect(() => { callbacks.current = { onChange, onRun } }, [onChange, onRun])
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
          EditorState.changeFilter.of(transaction => transaction.newDoc.length <= MAX_SOURCE_LENGTH),
          EditorView.lineWrapping,
          EditorView.contentAttributes.of({
            'aria-describedby': 'editor-keyboard-help',
            spellcheck: 'false', autocapitalize: 'off', autocorrect: 'off',
          }),
          EditorView.updateListener.of(update => {
            if (update.docChanged) callbacks.current.onChange(update.state.doc.toString())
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
      autocompletion({ override: [context => complete(context, t)] }),
    ]) })
    view.scrollDOM.setAttribute('aria-label', t('Scrollable code area'))
  }, [localeConfig, t])
  useEffect(() => {
    const view = editor.current
    if (view && view.state.doc.toString() !== value) {
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: value },
        annotations: isolateHistory.of('full'),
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
    done: t("Nicely done. What will you try next?"),
    stopped: t("Taking a breather. Ready to try again?"),
    error: t("Let’s try a little change"),
  }

  return (
    <section className="panel editor-panel" aria-labelledby="editor-title">
      <header className="panel-header">
        <div className="panel-heading"><span className="panel-step">01</span><h2 id="editor-title">{t("Your code")}</h2></div>
        <span className="language-tag">LOGO</span>
      </header>
      <div className="editor-file-bar"><span><i />my-drawing.logo</span><div className="icon-actions"><button className="icon-button" onClick={() => { if (editor.current) undo(editor.current) }} aria-label={t("Undo")} title={t("Undo (⌘/Ctrl Z)")}><Undo2 size={15} /></button><button ref={redoControl} className="icon-button" onClick={() => { if (editor.current) redo(editor.current) }} aria-label={t("Redo")} title={t("Redo")}><Redo2 size={15} /></button></div></div>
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
      <div className="editor-position"><span>{t('Ln {line}, Col {column}', cursor)}</span><span>{t("Make a little magic")} <span aria-hidden="true">✧</span></span></div>
      <div className={`output-area ${issue ? 'has-error' : ''}`} role={issue ? 'alert' : 'status'} aria-live={status === 'running' ? 'off' : 'polite'}>
        <div className="output-heading">{issue ? <CircleAlert size={15} /> : status === 'done' ? <Check size={15} /> : <ArrowRight size={15} />}<span>{messages[status]}</span></div>
        {issue && <><strong>{t(issue.message)}</strong><p>{t(issue.hint)}</p></>}
        {output && <pre aria-label={t("Program output")}>{output}</pre>}
        {!issue && !output && <p>{status === 'ready' ? t("Your turtle is listening. Tell it what to draw!") : status === 'done' ? t("Change a number, add a turn, make it yours.") : status === 'running' ? t("You can stop at any time.") : t("Your code and drawing are still here.")}</p>}
      </div>
      <div className="editor-run-bar"><button ref={runControl} className="run-button" onClick={onRun} disabled={status === 'running' || !value.trim()}><Play size={16} fill="currentColor" />{t("Run code")}<CornerDownLeft size={14} /></button><button ref={stopControl} className="stop-button" onClick={onStop} disabled={status !== 'running'}><Square size={12} fill="currentColor" />{t("Stop")}</button></div>
      <div className="keyboard-hint" id="editor-keyboard-help"><kbd>⌘ / Ctrl</kbd> + <kbd>Enter</kbd> {t("to run")} <span>{t("· Esc, then Tab to leave editor")}</span></div>
    </section>
  )
}
