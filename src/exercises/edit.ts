import { sameCell, wallKey } from './model'
import type { Cell, Exercise, Wall } from './model'

export type Tool = 'obstacle' | 'start' | 'finish' | 'horizontal' | 'vertical' | 'erase'
export type Edge = 'top' | 'bottom' | 'left' | 'right'
export function edgeWall(cell: Cell, edge: Edge): Wall {
  return {
    col: cell.col + (edge === 'right' ? 1 : 0),
    row: cell.row + (edge === 'bottom' ? 1 : 0),
    orientation: edge === 'top' || edge === 'bottom' ? 'horizontal' : 'vertical',
  }
}

export function placePiece(exercise: Exercise, tool: Tool, cell: Cell, edge: Edge): Exercise {
  const occupied = sameCell(cell, exercise.start) || sameCell(cell, exercise.finish)
  const obstacle = exercise.obstacles.some(item => sameCell(item, cell))
  if (tool === 'start' || tool === 'finish') {
    if (occupied || obstacle) return exercise
    return { ...exercise, [tool]: cell }
  }
  if (tool === 'obstacle') {
    if (occupied || obstacle) return exercise
    return { ...exercise, obstacles: [...exercise.obstacles, cell] }
  }
  const wall = edgeWall(cell, edge)
  if (tool === 'erase') {
    const obstacles = exercise.obstacles.filter(item => !sameCell(item, cell))
    const walls = exercise.walls.filter(item => wallKey(item) !== wallKey(wall))
    if (obstacles.length === exercise.obstacles.length && walls.length === exercise.walls.length) return exercise
    return { ...exercise, obstacles, walls }
  }
  if (exercise.walls.some(item => wallKey(item) === wallKey(wall))) return exercise
  return { ...exercise, walls: [...exercise.walls, wall] }
}
