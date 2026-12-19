import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { ArrowLeft, Download, Flag, Pencil, Plus, Trash2, Upload } from 'lucide-react'
import { Dialog } from '../components/Dialog'
import { trackEvent } from '../analytics'
import { useLanguage } from '../i18n'
import { downloadBlob, safeFilename } from '../logo/render'
import { starterExercises } from './catalog'
import { ExerciseBoard } from './ExerciseBoard'
import { ExerciseBuilder } from './ExerciseBuilder'
import type { BoardHistory } from './ExerciseBuilder'
import { ExerciseSolver } from './ExerciseSolver'
import { blankExercise, isExercise, MAX_EXERCISE_FILE_SIZE, parseExercise } from './model'
import type { Exercise } from './model'
import { loadExercises, saveExercises } from './storage'
import type { ExerciseWorkspace } from './storage'

interface Props { onMessage(message: string): void }
type View = { kind: 'list' } | { kind: 'builder' } | { kind: 'solve'; exercise: Exercise; testing: boolean }

function persistenceSnapshot(workspace: ExerciseWorkspace): ExerciseWorkspace {
  return workspace.draft && !workspace.draft.title.trim()
    ? { ...workspace, draft: { ...workspace.draft, title: 'My exercise' } } : workspace
}

export function Exercises({ onMessage }: Props) {
  const { t } = useLanguage()
  const [workspace, setWorkspace] = useState<ExerciseWorkspace>(loadExercises)
  const [view, setView] = useState<View>({ kind: 'list' })
  const [saveState, setSaveState] = useState<'saving' | 'saved' | 'unavailable'>('saving')
  const [history, setHistory] = useState<BoardHistory>({ past: [], future: [] })
  const [pending, setPending] = useState<Exercise | null>(null)
  const [pendingDeletion, setPendingDeletion] = useState<{ kind: 'draft' | 'exercise'; exercise: Exercise } | null>(null)
  const [error, setError] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)
  const importVersion = useRef(0)
  const disposed = useRef(false)
  const latest = useRef(workspace)
  useEffect(() => {
    latest.current = workspace
    const timer = setTimeout(() => {
      setSaveState(saveExercises(persistenceSnapshot(workspace)) ? 'saved' : 'unavailable')
    }, 300)
    return () => clearTimeout(timer)
  }, [workspace])
  useEffect(() => {
    disposed.current = false
    const save = () => saveExercises(persistenceSnapshot(latest.current))
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (!save()) { event.preventDefault(); event.returnValue = '' }
    }
    window.addEventListener('pagehide', save)
    window.addEventListener('beforeunload', beforeUnload)
    return () => {
      save()
      disposed.current = true
      window.removeEventListener('pagehide', save)
      window.removeEventListener('beforeunload', beforeUnload)
    }
  }, [])

  const updateWorkspace = (next: ExerciseWorkspace) => {
    latest.current = next
    setWorkspace(next)
    setSaveState('saving')
  }
  const beginDraft = (exercise: Exercise) => {
    importVersion.current++
    updateWorkspace({ ...latest.current, draft: exercise })
    setHistory({ past: [], future: [] })
    setView({ kind: 'builder' })
    setError('')
  }
  const replaceDraft = (exercise: Exercise) => {
    if (latest.current.draft) setPending(exercise)
    else beginDraft(exercise)
  }
  const changeDraft = (exercise: Exercise) => {
    const current = workspace.draft
    if (current) setHistory(previous => ({ past: [...previous.past.slice(-99), current], future: [] }))
    // An empty title is an editable state but never written as an invalid saved board.
    updateWorkspace({ ...workspace, draft: exercise })
  }
  const saveDraft = () => {
    const draft = workspace.draft
    if (!draft || !isExercise(draft)) return
    const others = workspace.exercises.filter(exercise => exercise.id !== draft.id)
    if (others.length >= 100) { setError(t('You can save up to 100 exercises. Export a JSON backup to keep more.')); return }
    const next = { ...workspace, exercises: [...others, draft] }
    const saved = saveExercises(next)
    trackEvent('exercise-save')
    updateWorkspace(next)
    setSaveState(saved ? 'saved' : 'unavailable')
    onMessage(t(saved ? 'Exercise saved in this browser. Export JSON for a backup.'
      : 'Browser storage is unavailable. Export JSON and save your code before leaving.'))
  }
  const deleteExercise = () => {
    if (!pendingDeletion) return
    const { kind, exercise } = pendingDeletion
    trackEvent(kind === 'draft' ? 'exercise-delete-draft' : 'exercise-delete')
    const current = latest.current
    const exercises = kind === 'exercise' ? current.exercises.filter(item => item.id !== exercise.id) : current.exercises
    const removesDraft = current.draft?.id === exercise.id
    const draft = removesDraft ? null : current.draft
    const attempts = { ...current.attempts }
    if (!exercises.some(item => item.id === exercise.id)) delete attempts[exercise.id]
    const next = { ...current, exercises, draft, attempts }
    importVersion.current++
    if (removesDraft) setHistory({ past: [], future: [] })
    updateWorkspace(next)
    setSaveState(saveExercises(persistenceSnapshot(next)) ? 'saved' : 'unavailable')
    setPendingDeletion(null)
    setError('')
    setView({ kind: 'list' })
  }
  const importExercise = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const version = ++importVersion.current
    try {
      if (file.size > MAX_EXERCISE_FILE_SIZE) throw Error()
      const exercise = parseExercise(await file.text())
      if (disposed.current || version !== importVersion.current) return
      trackEvent('exercise-import')
      // Imported boards become independent copies, never overwrite a starter or custom board.
      replaceDraft({ ...exercise, id: crypto.randomUUID() })
      setError('')
    } catch {
      if (!disposed.current && version === importVersion.current) setError(t('That exercise file is invalid or too large. Your current work is safe.'))
    }
  }
  const exportExercise = () => {
    const exercise = view.kind === 'solve' ? view.exercise : workspace.draft
    if (!exercise || !isExercise(exercise)) return
    trackEvent('exercise-export')
    downloadBlob(new Blob([JSON.stringify(exercise, null, 2)], { type: 'application/json' }), `${safeFilename(exercise.title)}.exercise.json`)
  }
  const active = view.kind === 'solve' ? view.exercise : view.kind === 'builder' ? workspace.draft : null
  return (
    <section className="exercises-section" id="exercises" aria-labelledby="exercises-title">
      <header className="exercises-heading">
        <div><div className="eyebrow">{t('LEARN BY FINDING YOUR WAY')}</div><h2 id="exercises-title">{t('Turtle challenges')}</h2>
          <p>{t('Give your turtle directions. Find a route. Reach the flag.')}</p></div>
        <div className="exercise-actions">
          {view.kind !== 'list' && <button className="text-button" onClick={() => setView({ kind: 'list' })}><ArrowLeft size={15} />{t('All exercises')}</button>}
          <button className="text-button" onClick={() => fileInput.current?.click()}><Upload size={15} />{t('Import exercise')}</button>
          {active && <button className="text-button" onClick={exportExercise} disabled={!isExercise(active)}><Download size={15} />{t('Export exercise')}</button>}
          {view.kind === 'builder' && workspace.draft && <button className="text-button" onClick={() => setPendingDeletion({ kind: 'draft', exercise: workspace.draft! })}><Trash2 size={15} />{t('Delete draft')}</button>}
          <button className="primary-button" onClick={() => {
            trackEvent('exercise-create')
            replaceDraft({ ...blankExercise(), title: t('My exercise') })
          }}><Plus size={15} />{t('Create exercise')}</button>
        </div>
      </header>
      <input ref={fileInput} type="file" accept=".json,application/json" hidden aria-label={t('Exercise JSON file')} onChange={importExercise} />
      <p className="exercise-save-status" role="status">{saveState === 'saved' ? t('Exercises and solutions saved on this device.')
        : saveState === 'unavailable' ? t('Browser storage is unavailable. Export JSON and save your code before leaving.') : t('Saving your ideas…')}</p>
      {error && <p className="library-import-error" role="alert">{error}</p>}
      {view.kind === 'list' && <>
        {workspace.draft && <div className="draft-banner"><span>{t('Your exercise draft')}: {workspace.draft.title}</span>
          <div className="exercise-actions">
            <button className="text-button" onClick={() => { trackEvent('exercise-continue'); setView({ kind: 'builder' }) }}><Pencil size={15} />{t('Continue editing')}</button>
            <button className="text-button" onClick={() => setPendingDeletion({ kind: 'draft', exercise: workspace.draft! })}><Trash2 size={15} />{t('Delete draft')}</button>
          </div></div>}
        <h3>{t('Start with a challenge')}</h3>
        <div className="exercise-cards">{starterExercises.map((exercise, index) =>
          <button key={exercise.id} className="exercise-card" onClick={() => { trackEvent('exercise-solve'); setView({ kind: 'solve', exercise, testing: false }) }}>
            <div className="exercise-thumbnail"><ExerciseBoard exercise={exercise} /></div>
            <span className="exercise-number">{String(index + 1).padStart(2, '0')}</span>
            <h4>{t(exercise.title)}</h4><p>{t(exercise.instructions)}</p><span className="exercise-card-link"><Flag size={14} />{t('Solve exercise')}</span>
          </button>)}</div>
        {workspace.exercises.length > 0 && <>
          <h3>{t('Your exercises')}</h3>
          <div className="custom-exercises">{workspace.exercises.map(exercise =>
            <article key={exercise.id} className="panel custom-exercise">
              <div><h4>{exercise.title}</h4><p>{exercise.instructions}</p></div>
              <div className="exercise-actions">
                <button className="text-button" onClick={() => { trackEvent('exercise-solve'); setView({ kind: 'solve', exercise, testing: false }) }}><Flag size={15} />{t('Solve exercise')}</button>
                <button className="text-button" onClick={() => {
                  trackEvent('exercise-edit')
                  if (workspace.draft && JSON.stringify(workspace.draft) !== JSON.stringify(exercise)) setPending(exercise)
                  else beginDraft(exercise)
                }}><Pencil size={15} />{t('Edit exercise')}</button>
                <button className="text-button" onClick={() => setPendingDeletion({ kind: 'exercise', exercise })}><Trash2 size={15} />{t('Delete exercise')}</button>
              </div>
            </article>)}</div>
        </>}
      </>}
      {view.kind === 'builder' && workspace.draft && <ExerciseBuilder exercise={workspace.draft} history={history}
        onChange={changeDraft} onUndo={() => {
          if (!history.past.length || !workspace.draft) return
          updateWorkspace({ ...workspace, draft: history.past.at(-1)! })
          setHistory({ past: history.past.slice(0, -1), future: [workspace.draft, ...history.future] })
        }} onRedo={() => {
          if (!history.future.length || !workspace.draft) return
          updateWorkspace({ ...workspace, draft: history.future[0] })
          setHistory({ past: [...history.past, workspace.draft], future: history.future.slice(1) })
        }} onSave={saveDraft} onTest={() => {
          if (workspace.draft && isExercise(workspace.draft)) {
            trackEvent('exercise-test')
            setView({ kind: 'solve', exercise: workspace.draft, testing: true })
          }
        }} />}
      {view.kind === 'solve' && <>
        <div className="exercise-brief"><div><h3>{t(view.exercise.title)}</h3><p>{t(view.exercise.instructions)}</p></div>
          {view.testing && <button className="text-button" onClick={() => setView({ kind: 'builder' })}><Pencil size={15} />{t('Back to editing')}</button>}</div>
        <p className="exercise-rules">{t('The turtle’s center cannot touch a wall or rock. home returns to the start; clearscreen resets the attempt. Pen up does not bypass obstacles.')}</p>
        <ExerciseSolver key={`${view.exercise.id}:${JSON.stringify(view.exercise)}`} exercise={view.exercise}
          code={workspace.attempts && Object.hasOwn(workspace.attempts, view.exercise.id) ? workspace.attempts[view.exercise.id] : ''}
          saveState={saveState} onMessage={onMessage} onChange={code => {
            updateWorkspace({ ...workspace, attempts: { ...workspace.attempts, [view.exercise.id]: code } })
          }} />
      </>}
      {pending && <Dialog title={t('Replace your exercise draft?')} onClose={() => setPending(null)}>
        <p className="dialog-intro">{t('Your draft will be replaced. Export it as JSON first if you want to keep a copy. Saved exercises are not removed.')}</p>
        <div className="replace-actions">
          <button className="primary-button" onClick={() => { beginDraft(pending); setPending(null) }}>{t('Replace draft')}</button>
          <button className="text-button" onClick={() => setPending(null)}>{t('Keep editing')}</button>
        </div>
      </Dialog>}
      {pendingDeletion && <Dialog title={t(pendingDeletion.kind === 'draft' ? 'Delete your exercise draft?' : 'Delete this exercise?')} onClose={() => setPendingDeletion(null)}>
        <p className="dialog-intro">{pendingDeletion.exercise.title}</p>
        <p className="dialog-intro">{t(pendingDeletion.kind === 'draft'
          ? 'Your draft will be deleted. Saved exercises are not removed. This cannot be undone.'
          : 'This exercise, its draft, and its saved solution will be deleted from this browser. This cannot be undone.')}</p>
        <div className="replace-actions">
          <button className="primary-button" onClick={deleteExercise}>{t(pendingDeletion.kind === 'draft' ? 'Delete draft' : 'Delete exercise')}</button>
          <button className="text-button" onClick={() => setPendingDeletion(null)}>{t('Cancel')}</button>
        </div>
      </Dialog>}
    </section>
  )
}
