import { initialTurtle, STAGE_SIZE } from '../logo/protocol'
import type { Scene } from '../logo/protocol'

export const BOARD_CELLS = 16
export const CELL_SIZE = STAGE_SIZE / BOARD_CELLS
export const MAX_EXERCISE_FILE_SIZE = 100_000
export interface Cell { col: number; row: number }
export interface Wall extends Cell { orientation: 'horizontal' | 'vertical' }
export interface Exercise {
  version: 1
  id: string
  title: string
  instructions: string
  start: Cell
  heading: number
  finish: Cell
  obstacles: Cell[]
  walls: Wall[]
}

export const sameCell = (a: Cell, b: Cell) => a.col === b.col && a.row === b.row
export const wallKey = (wall: Wall) => `${wall.orientation}:${wall.col}:${wall.row}`
export const cellKey = (cell: Cell) => `${cell.col}:${cell.row}`
export const cellCenter = ({ col, row }: Cell) => ({
  x: -STAGE_SIZE / 2 + (col + 0.5) * CELL_SIZE,
  y: STAGE_SIZE / 2 - (row + 0.5) * CELL_SIZE,
})
export const worldCell = (point: { x: number; y: number }): Cell => ({
  col: Math.floor((point.x + STAGE_SIZE / 2) / CELL_SIZE),
  row: Math.floor((STAGE_SIZE / 2 - point.y) / CELL_SIZE),
})
export const atFinish = (exercise: Exercise, point: { x: number; y: number }) =>
  sameCell(exercise.finish, worldCell(point))

export function exerciseScene(exercise?: Exercise): Scene {
  return {
    segments: [],
    turtle: {
      ...initialTurtle(),
      ...(exercise ? { ...cellCenter(exercise.start), heading: exercise.heading } : {}),
    },
  }
}

export function blankExercise(): Exercise {
  return {
    version: 1, id: crypto.randomUUID(), title: 'My exercise', instructions: '',
    start: { col: 3, row: 12 }, heading: 0, finish: { col: 11, row: 3 },
    obstacles: [], walls: [],
  }
}

const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
const coordinate = (value: unknown, max: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= max
const isCell = (value: unknown): value is Cell =>
  record(value) && coordinate(value.col, BOARD_CELLS - 1) && coordinate(value.row, BOARD_CELLS - 1)
const isWall = (value: unknown): value is Wall => record(value) && (
  value.orientation === 'horizontal'
    ? coordinate(value.col, BOARD_CELLS - 1) && coordinate(value.row, BOARD_CELLS)
    : value.orientation === 'vertical' && coordinate(value.col, BOARD_CELLS) && coordinate(value.row, BOARD_CELLS - 1)
)

export function isExercise(value: unknown): value is Exercise {
  if (!record(value) || value.version !== 1 ||
    typeof value.id !== 'string' || !value.id.trim() || value.id.length > 100 ||
    typeof value.title !== 'string' || !value.title.trim() || value.title.length > 80 ||
    typeof value.instructions !== 'string' || value.instructions.length > 2000 ||
    !isCell(value.start) || !isCell(value.finish) || sameCell(value.start, value.finish) ||
    typeof value.heading !== 'number' || !Number.isFinite(value.heading) || value.heading < 0 || value.heading >= 360 ||
    !Array.isArray(value.obstacles) || value.obstacles.length > BOARD_CELLS ** 2 || !value.obstacles.every(isCell) ||
    !Array.isArray(value.walls) || value.walls.length > 2 * BOARD_CELLS * (BOARD_CELLS + 1) || !value.walls.every(isWall)) return false
  const { start, finish } = value
  return new Set(value.obstacles.map(cellKey)).size === value.obstacles.length &&
    new Set(value.walls.map(wallKey)).size === value.walls.length &&
    !value.obstacles.some(cell => sameCell(cell, start) || sameCell(cell, finish))
}

export function parseExercise(source: string): Exercise {
  if (source.length > MAX_EXERCISE_FILE_SIZE) throw new Error('Invalid exercise file.')
  const value: unknown = JSON.parse(source)
  if (!isExercise(value)) throw new Error('Invalid exercise file.')
  // Copy only known fields; imported data never becomes arbitrary application state.
  return {
    version: 1, id: value.id, title: value.title, instructions: value.instructions,
    start: { col: value.start.col, row: value.start.row }, heading: value.heading,
    finish: { col: value.finish.col, row: value.finish.row },
    obstacles: value.obstacles.map(({ col, row }) => ({ col, row })),
    walls: value.walls.map(({ col, row, orientation }) => ({ col, row, orientation })),
  }
}
