import { useRef, useState } from 'react'
import { trackEvent } from '../analytics'
import { CommandGuide } from '../components/CommandGuide'
import { Editor } from '../components/Editor'
import type { EditorHandle } from '../components/Editor'
import { Stage } from '../components/Stage'
import { useRunner } from '../hooks/useRunner'
import { useLanguage } from '../i18n'
import { downloadBlob, safeFilename } from '../logo/render'
import { atFinish } from './model'
import type { Exercise } from './model'

interface Props {
  exercise: Exercise
  code: string
  saveState: 'saving' | 'saved' | 'unavailable'
  onChange(code: string): void
  onMessage(message: string): void
}

export function ExerciseSolver({ exercise, code, saveState, onChange, onMessage }: Props) {
  const { t } = useLanguage()
  const runner = useRunner(exercise)
  const editor = useRef<EditorHandle>(null)
  const [panel, setPanel] = useState('code')
  const success = runner.status === 'done' && atFinish(exercise, runner.scene.turtle)
  const result = success ? t('Flag reached! Exercise complete.') : t('Not at the flag yet. Change your code and try again.')
  return (
    <div className="exercise-solver">
      <div className={`exercise-outcome ${success ? 'is-success' : ''}`} role="status">
        {runner.status === 'done' ? result : t('Reach the flag without crossing walls, rocks, or the edge.')}
        <span>{t('40 Logo steps per cell · Every run starts fresh')}</span>
      </div>
      <nav className="mobile-tabs" aria-label={t('Playground areas')}>
        {[['code', 'Your code'], ['canvas', 'Canvas'], ['guide', 'Commands']].map(([id, name]) =>
          <button key={id} aria-pressed={panel === id} onClick={() => setPanel(id)}>{t(name)}</button>)}
      </nav>
      <div className={`workspace show-${panel}`}>
        <Editor ref={editor} exerciseMode resultMessage={result}
          value={code} title={exercise.title} libraries={[]} saveState={saveState}
          onTitleChange={() => {}} onNew={() => {}} onOpen={() => {}}
          onSave={() => {
            trackEvent('exercise-export-solution')
            downloadBlob(new Blob([code], { type: 'text/plain;charset=utf-8' }), `${safeFilename(exercise.title)}-solution.logo`)
          }}
          onChange={onChange} onRun={() => { trackEvent('exercise-run'); runner.run(code) }} onStop={runner.stop}
          status={runner.status} issue={runner.issue} output={runner.output} />
        <Stage exercise={exercise} scene={runner.scene} previewScene={null} previewEnabled={false} onPreview={() => {}}
          status={runner.status} title={exercise.title} speed={runner.speed} onSpeed={runner.setSpeed}
          onReset={() => { trackEvent('exercise-reset'); runner.reset() }} onMessage={onMessage} />
        <CommandGuide analyticsSection="exercises" onInsert={example => { editor.current?.insert(example); setPanel('code') }} />
      </div>
    </div>
  )
}
