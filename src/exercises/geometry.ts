import { STAGE_SIZE } from '../logo/protocol'
import { CELL_SIZE } from './model'
import type { Exercise, Wall } from './model'

interface Point { x: number; y: number }
interface Rectangle { left: number; right: number; bottom: number; top: number }
const EPSILON = 1e-8

export function wallEndpoints(wall: Wall): [Point, Point] {
  const x = -STAGE_SIZE / 2 + wall.col * CELL_SIZE
  const y = STAGE_SIZE / 2 - wall.row * CELL_SIZE
  return [{ x, y }, wall.orientation === 'horizontal' ? { x: x + CELL_SIZE, y } : { x, y: y - CELL_SIZE }]
}

// Slab intersection checks the whole path, including zero-width walls and corners.
function intersectionFraction(from: Point, to: Point, rect: Rectangle): number | null {
  let near = 0
  let far = 1
  for (const [origin, delta, min, max] of [
    [from.x, to.x - from.x, rect.left, rect.right],
    [from.y, to.y - from.y, rect.bottom, rect.top],
  ]) {
    if (Math.abs(delta) < EPSILON) {
      if (origin < min - EPSILON || origin > max + EPSILON) return null
    } else {
      const a = (min - origin) / delta
      const b = (max - origin) / delta
      near = Math.max(near, Math.min(a, b))
      far = Math.min(far, Math.max(a, b))
      if (near > far + EPSILON) return null
    }
  }
  return near
}

export type Collision = 'boundary' | 'wall' | 'obstacle'
export function collision(exercise: Exercise, from: Point, to: Point): Collision | null {
  if (from.x === to.x && from.y === to.y) return null
  let first: Collision | null = null
  let fraction = Infinity
  const consider = (hit: number | null, type: Collision) => {
    if (hit !== null && hit < fraction) { first = type; fraction = hit }
  }
  const half = STAGE_SIZE / 2
  for (const [origin, target] of [[from.x, to.x], [from.y, to.y]]) {
    if (Math.abs(target) >= half - EPSILON) {
      consider(((target > 0 ? half : -half) - origin) / (target - origin), 'boundary')
    }
  }
  for (const wall of exercise.walls) {
    const [a, b] = wallEndpoints(wall)
    consider(intersectionFraction(from, to, {
      left: Math.min(a.x, b.x), right: Math.max(a.x, b.x),
      bottom: Math.min(a.y, b.y), top: Math.max(a.y, b.y),
    }), 'wall')
  }
  for (const cell of exercise.obstacles) {
    const left = -STAGE_SIZE / 2 + cell.col * CELL_SIZE
    const top = STAGE_SIZE / 2 - cell.row * CELL_SIZE
    consider(intersectionFraction(from, to, { left, right: left + CELL_SIZE, top, bottom: top - CELL_SIZE }), 'obstacle')
  }
  return first
}
