import { useId } from 'react'
import { useLanguage } from '../i18n'
import { BOARD_CELLS, CELL_SIZE, cellKey, wallKey } from './model'
import type { Exercise } from './model'

export function ExerciseBoard({ exercise }: { exercise: Exercise }) {
  const { t } = useLanguage()
  const descriptionId = useId()
  const size = BOARD_CELLS * CELL_SIZE
  const { start, finish } = exercise
  const sx = (start.col + 0.5) * CELL_SIZE
  const sy = (start.row + 0.5) * CELL_SIZE
  const fx = finish.col * CELL_SIZE
  const fy = finish.row * CELL_SIZE
  return (
    <svg className="exercise-board" viewBox={`0 0 ${size} ${size}`} role="img" aria-describedby={descriptionId}
      aria-label={t('Exercise board: start at column {col}, row {row}. {obstacles} obstacles and {walls} wall segments.', {
        col: start.col + 1, row: start.row + 1, obstacles: exercise.obstacles.length, walls: exercise.walls.length,
      })}>
      <desc id={descriptionId}>
        {t('Finish at column {col}, row {row}. Starting heading {heading} degrees.', { col: finish.col + 1, row: finish.row + 1, heading: exercise.heading })}
        {' '}{exercise.obstacles.map(cell => t('Obstacle at column {col}, row {row}.', { col: cell.col + 1, row: cell.row + 1 })).join(' ')}
        {' '}{exercise.walls.map(wall => t(wall.orientation === 'horizontal'
          ? 'Horizontal wall on the top edge of column {col}, row {row}.'
          : 'Vertical wall on the left edge of column {col}, row {row}.', { col: wall.col + 1, row: wall.row + 1 })).join(' ')}
      </desc>
      <g className="exercise-grid" aria-hidden="true">
        {Array.from({ length: BOARD_CELLS + 1 }, (_, index) =>
          <path key={index} d={`M${index * CELL_SIZE} 0V${size}M0 ${index * CELL_SIZE}H${size}`} />)}
      </g>
      {exercise.obstacles.map(cell => <g key={cellKey(cell)} data-testid={`obstacle-${cell.col}-${cell.row}`} aria-hidden="true">
        <rect className="obstacle-cell" x={cell.col * CELL_SIZE + 1} y={cell.row * CELL_SIZE + 1} width={CELL_SIZE - 2} height={CELL_SIZE - 2} />
        <path className="obstacle-rock" d={`M${cell.col * CELL_SIZE + 7} ${cell.row * CELL_SIZE + 29}l3-15 12-6 10 10 2 13-15 3Z`} />
      </g>)}
      <g className="start-marker" data-testid="exercise-start" transform={`translate(${sx} ${sy})`} aria-hidden="true">
        <circle r="16" /><path d="M0 -10l-6 9h4v10h4V-1h4Z" transform={`rotate(${exercise.heading})`} />
      </g>
      <g className="finish-marker" data-testid="exercise-finish" transform={`translate(${fx} ${fy})`} aria-hidden="true">
        <rect x="2" y="2" width="36" height="36" rx="6" />
        <path className="flag-pole" d="M13 31V9M11 32h6" />
        <path className="flag-cloth" d="M14 9h16l-4 6 4 6H14Z" />
      </g>
      <g className="exercise-walls" aria-hidden="true">
        {exercise.walls.map(wall => <line key={wallKey(wall)} data-testid={`wall-${wallKey(wall)}`}
          x1={wall.col * CELL_SIZE} y1={wall.row * CELL_SIZE}
          x2={(wall.col + (wall.orientation === 'horizontal' ? 1 : 0)) * CELL_SIZE}
          y2={(wall.row + (wall.orientation === 'vertical' ? 1 : 0)) * CELL_SIZE} />)}
      </g>
      <rect className="exercise-boundary" x="2" y="2" width={size - 4} height={size - 4} aria-hidden="true" />
    </svg>
  )
}
