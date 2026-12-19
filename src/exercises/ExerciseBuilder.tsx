import { useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import { Eraser, Flag, Play, Redo2, Save, Undo2 } from 'lucide-react'
import { useLanguage } from '../i18n'
import { ExerciseBoard } from './ExerciseBoard'
import { BOARD_CELLS, sameCell } from './model'
import type { Exercise } from './model'
import { placePiece } from './edit'
import type { Edge, Tool } from './edit'

export interface BoardHistory { past: Exercise[]; future: Exercise[] }
interface Props {
  exercise: Exercise
  history: BoardHistory
  onChange(exercise: Exercise): void
  onUndo(): void
  onRedo(): void
  onSave(): void
  onTest(): void
}

const tools: { id: Tool; label: string }[] = [
  { id: 'horizontal', label: 'Horizontal wall' }, { id: 'vertical', label: 'Vertical wall' },
  { id: 'obstacle', label: 'Obstacle' }, { id: 'start', label: 'Start' },
  { id: 'finish', label: 'Finish' }, { id: 'erase', label: 'Erase' },
]

export function ExerciseBuilder({ exercise, history, onChange, onUndo, onRedo, onSave, onTest }: Props) {
  const { t } = useLanguage()
  const [tool, setTool] = useState<Tool>('obstacle')
  const [edge, setEdge] = useState<Edge>('top')
  const [selected, setSelected] = useState(0)
  const [notice, setNotice] = useState('')
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const needsEdge = tool === 'horizontal' || tool === 'vertical' || tool === 'erase'
  const allowedEdges: Edge[] = tool === 'horizontal' ? ['top', 'bottom']
    : tool === 'vertical' ? ['left', 'right'] : ['top', 'bottom', 'left', 'right']
  const activeEdge = allowedEdges.includes(edge) ? edge : allowedEdges[0]
  const edgeLabels = { top: 'Top edge', bottom: 'Bottom edge', left: 'Left edge', right: 'Right edge' }
  const apply = (index: number, event: MouseEvent<HTMLButtonElement>) => {
    const cell = { col: index % BOARD_CELLS, row: Math.floor(index / BOARD_CELLS) }
    let targetEdge = activeEdge
    // Pointer clicks pick the nearest edge; keyboard activation uses the edge selector.
    if (event.detail > 0 && needsEdge) {
      const bounds = event.currentTarget.getBoundingClientRect()
      const x = (event.clientX - bounds.left) / bounds.width
      const y = (event.clientY - bounds.top) / bounds.height
      const distances = { top: y, bottom: 1 - y, left: x, right: 1 - x }
      targetEdge = allowedEdges.reduce((a, b) => distances[a] <= distances[b] ? a : b)
    }
    const next = placePiece(exercise, tool, cell, targetEdge)
    setSelected(index)
    if (next !== exercise) {
      onChange(next)
      setNotice(t('Board updated.'))
    } else setNotice(t('No change. Keep start and finish on different empty cells. Use Erase to remove pieces.'))
  }
  const validTitle = Boolean(exercise.title.trim())
  return (
    <div className="exercise-builder">
      <section className="panel builder-tools" aria-labelledby="builder-title">
        <h2 id="builder-title">{t('Build an exercise')}</h2>
        <label>{t('Exercise title')}<input value={exercise.title} maxLength={80}
          onChange={event => onChange({ ...exercise, title: event.target.value })} /></label>
        <label>{t('Instructions')}<textarea value={exercise.instructions} maxLength={2000} rows={4}
          onChange={event => onChange({ ...exercise, instructions: event.target.value })} /></label>
        <label>{t('Starting direction')}<select aria-label={t('Starting direction')} value={exercise.heading}
          onChange={event => onChange({ ...exercise, heading: Number(event.target.value) })}>
          <option value={0}>{t('Up')} (0°)</option><option value={90}>{t('Right')} (90°)</option>
          <option value={180}>{t('Down')} (180°)</option><option value={270}>{t('Left')} (270°)</option>
          {![0, 90, 180, 270].includes(exercise.heading) && <option value={exercise.heading}>{exercise.heading}°</option>}
        </select></label>
        <div className="builder-palette" role="group" aria-label={t('Exercise pieces')}>
          {tools.map(item => <button key={item.id} aria-pressed={tool === item.id} onClick={() => { setTool(item.id); setNotice('') }}>
            {item.id === 'erase' ? <Eraser size={15} /> : item.id === 'finish' ? <Flag size={15} /> : <span className={`piece-icon piece-${item.id}`} aria-hidden="true" />}
            {t(item.label)}
          </button>)}
        </div>
        {needsEdge && <label>{t('Wall edge')}<select aria-label={t('Wall edge')} value={activeEdge} onChange={event => setEdge(event.target.value as Edge)}>
          {allowedEdges.map(value => <option key={value} value={value}>{t(edgeLabels[value])}</option>)}
        </select></label>}
        <p>{t('Click a cell to place a piece. For walls, click near an edge. Use arrow keys to move, then Enter or Space to place. The edge selector controls keyboard placement and erasing.')}</p>
        <div className="exercise-actions">
          <button className="text-button" onClick={onUndo} disabled={!history.past.length}><Undo2 size={15} />{t('Undo board change')}</button>
          <button className="text-button" onClick={onRedo} disabled={!history.future.length}><Redo2 size={15} />{t('Redo board change')}</button>
        </div>
        <div className="exercise-actions">
          <button className="primary-button" onClick={onTest} disabled={!validTitle}><Play size={15} />{t('Test exercise')}</button>
          <button className="text-button" onClick={onSave} disabled={!validTitle}><Save size={15} />{t('Save exercise')}</button>
        </div>
        {!validTitle && <p role="alert">{t('Give your exercise a title before saving or testing.')}</p>}
        <p role="status" className="builder-notice">{notice}</p>
      </section>
      <section className="panel builder-stage" aria-label={t('Exercise grid editor')}>
        <div className="builder-board-scroll"><div className="builder-grid-board">
          <ExerciseBoard exercise={exercise} />
          <div className="builder-cells" role="group" aria-label={t('Editable cells')}>
            {Array.from({ length: BOARD_CELLS ** 2 }, (_, index) => {
              const cell = { col: index % BOARD_CELLS, row: Math.floor(index / BOARD_CELLS) }
              const contents = [
                sameCell(cell, exercise.start) ? t('Start') : '',
                sameCell(cell, exercise.finish) ? t('Finish') : '',
                exercise.obstacles.some(item => sameCell(item, cell)) ? t('Obstacle') : '',
                ...exercise.walls.filter(wall =>
                  wall.orientation === 'horizontal'
                    ? wall.col === cell.col && (wall.row === cell.row || wall.row === cell.row + 1)
                    : wall.row === cell.row && (wall.col === cell.col || wall.col === cell.col + 1))
                  .map(wall => t(edgeLabels[wall.orientation === 'horizontal'
                    ? wall.row === cell.row ? 'top' : 'bottom'
                    : wall.col === cell.col ? 'left' : 'right'])),
              ].filter(Boolean).join(', ') || t('Empty')
              return <button key={index} ref={element => { buttons.current[index] = element }}
                tabIndex={selected === index ? 0 : -1} data-cell={`${cell.col}-${cell.row}`}
                aria-label={t('Column {col}, row {row}: {contents}', { col: cell.col + 1, row: cell.row + 1, contents })}
                onFocus={() => setSelected(index)} onClick={event => apply(index, event)}
                onKeyDown={event => {
                  const offsets: Record<string, number> = { ArrowUp: -BOARD_CELLS, ArrowDown: BOARD_CELLS, ArrowLeft: -1, ArrowRight: 1 }
                  if (!Object.hasOwn(offsets, event.key)) return
                  event.preventDefault()
                  const next = index + offsets[event.key]
                  if (next < 0 || next >= BOARD_CELLS ** 2 ||
                    (event.key === 'ArrowLeft' && cell.col === 0) ||
                    (event.key === 'ArrowRight' && cell.col === BOARD_CELLS - 1)) return
                  buttons.current[next]?.focus()
                }} />
            })}
          </div>
        </div></div>
        <p className="board-legend">{t('16 × 16 cells · 40 Logo steps per cell')}<br />{t('Arrow = start · Flag = finish · Rocks and walls block movement')}</p>
      </section>
    </div>
  )
}
