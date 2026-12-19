import { cellKey, wallKey } from './model'
import type { Cell, Exercise, Wall } from './model'

// Describe the route by its corners, then enclose every cell in a one-cell-wide
// corridor. Only consecutive route cells share an opening, so nearby stretches
// cannot accidentally create a shortcut. Both ends are capped.
function corridor(corners: Cell[]): Pick<Exercise, 'start' | 'finish' | 'walls'> {
  const route: Cell[] = [corners[0]]
  for (const target of corners.slice(1)) {
    const from = route.at(-1)!
    const dc = Math.sign(target.col - from.col)
    const dr = Math.sign(target.row - from.row)
    const distance = Math.abs(target.col - from.col) + Math.abs(target.row - from.row)
    for (let step = 1; step <= distance; step++) {
      route.push({ col: from.col + dc * step, row: from.row + dr * step })
    }
  }
  const walls = new Map<string, Wall>()
  route.forEach((cell, index) => {
    const neighbors = [route[index - 1], route[index + 1]].filter(Boolean)
    const edges: [Cell, Wall][] = [
      [{ col: cell.col, row: cell.row - 1 }, { ...cell, orientation: 'horizontal' }],
      [{ col: cell.col, row: cell.row + 1 }, { col: cell.col, row: cell.row + 1, orientation: 'horizontal' }],
      [{ col: cell.col - 1, row: cell.row }, { ...cell, orientation: 'vertical' }],
      [{ col: cell.col + 1, row: cell.row }, { col: cell.col + 1, row: cell.row, orientation: 'vertical' }],
    ]
    for (const [neighbor, wall] of edges) {
      if (!neighbors.some(next => cellKey(next) === cellKey(neighbor))) walls.set(wallKey(wall), wall)
    }
  })
  return { start: route[0], finish: route.at(-1)!, walls: [...walls.values()] }
}

const cell = (col: number, row: number): Cell => ({ col, row })

export const starterExercises: Exercise[] = [
  {
    version: 1, id: 'corridor-forward', title: 'The first corridor',
    instructions: 'Learn forward (fd). The flag is four cells ahead inside the walls. Each cell is 40 Logo steps. Choose a distance that stops at the flag, not at the end wall.',
    heading: 0, obstacles: [],
    ...corridor([cell(7, 12), cell(7, 8)]),
  },
  {
    version: 1, id: 'corridor-back', title: 'Back out safely',
    instructions: 'Learn back (bk). The turtle faces a wall, but the flag is three cells behind it. Move backward without turning; back keeps the turtle facing the same way.',
    heading: 0, obstacles: [],
    ...corridor([cell(7, 7), cell(7, 10)]),
  },
  {
    version: 1, id: 'corridor-right', title: 'A corner to the right',
    instructions: 'Learn right (rt) with forward. Follow the corridor three cells ahead, then four cells to the right. A right 90 turns in place; it does not move the turtle.',
    heading: 0, obstacles: [],
    ...corridor([cell(4, 11), cell(4, 8), cell(8, 8)]),
  },
  {
    version: 1, id: 'corridor-left', title: 'A corner to the left',
    instructions: 'Learn left (lt) with forward. Go three cells ahead, then five cells to the left. Use left 90 at the corner and count the cells before moving.',
    heading: 0, obstacles: [],
    ...corridor([cell(11, 12), cell(11, 9), cell(6, 9)]),
  },
  {
    version: 1, id: 'corridor-slalom', title: 'Between the walls',
    instructions: 'Practice right and left. Follow the winding corridor: up two cells, right two, up three, left four, then up two to the flag. Turns are relative to the direction the turtle faces.',
    heading: 0, obstacles: [],
    ...corridor([cell(7, 13), cell(7, 11), cell(9, 11), cell(9, 8), cell(5, 8), cell(5, 6)]),
  },
  {
    version: 1, id: 'corridor-heading', title: 'Choose a compass direction',
    instructions: 'Learn setheading (seth) with forward. The turtle starts facing right. Follow the corridor up three cells, right four, then down two. Headings are 0 up, 90 right, 180 down, and 270 left.',
    heading: 90, obstacles: [],
    ...corridor([cell(4, 11), cell(4, 8), cell(8, 8), cell(8, 10)]),
  },
  {
    version: 1, id: 'corridor-repeat', title: 'A staircase recipe',
    instructions: 'Learn repeat. Each stair goes up two cells, right two cells, then faces up again. Put that pattern inside repeat 3 [ ... ] to climb the walled staircase using the movement commands you know.',
    heading: 0, obstacles: [],
    ...corridor([cell(3, 13), cell(3, 11), cell(5, 11), cell(5, 9), cell(7, 9), cell(7, 7), cell(9, 7)]),
  },
  {
    version: 1, id: 'corridor-variable', title: 'One distance, many moves',
    instructions: 'Learn make and :name. Store 120 steps with make "side 120, then use forward :side for each leg. The corridor goes up, right, down, and right, three cells each. Reuse the same distance at every turn.',
    heading: 0, obstacles: [],
    ...corridor([cell(3, 12), cell(3, 9), cell(6, 9), cell(6, 12), cell(9, 12)]),
  },
  {
    version: 1, id: 'corridor-for', title: 'Growing stairs',
    instructions: 'Learn for. The stairs grow: up one and right one cell, then up two and right two, then up three and right three. Try for [distance 40 120 40] [ ... ] and use forward :distance for both legs. Face up again after each stair.',
    heading: 0, obstacles: [],
    ...corridor([cell(3, 13), cell(3, 12), cell(4, 12), cell(4, 10), cell(6, 10), cell(6, 7), cell(9, 7)]),
  },
  {
    version: 1, id: 'corridor-procedure', title: 'Teach the turtle a stair',
    instructions: 'Learn to and end. Define a command named stair that goes up two cells, right three cells, then faces up again. Enclose its instructions in to stair ... end, then call stair three times to follow the corridor.',
    heading: 0, obstacles: [],
    ...corridor([cell(2, 13), cell(2, 11), cell(5, 11), cell(5, 9), cell(8, 9), cell(8, 7), cell(11, 7)]),
  },
]
