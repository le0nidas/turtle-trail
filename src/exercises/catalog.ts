import type { Exercise } from './model'

export const starterExercises: Exercise[] = [
  {
    version: 1, id: 'first-steps', title: 'First steps',
    instructions: 'Reach the flag four cells ahead. Each cell is 40 Logo steps. Try forward.',
    start: { col: 7, row: 12 }, heading: 0, finish: { col: 7, row: 8 },
    obstacles: [], walls: [],
  },
  {
    version: 1, id: 'take-a-turn', title: 'Take a turn',
    instructions: 'Go up three cells, then right four cells to the flag. A quarter turn is 90 degrees.',
    start: { col: 4, row: 11 }, heading: 0, finish: { col: 8, row: 8 },
    obstacles: [], walls: [{ col: 4, row: 8, orientation: 'horizontal' }],
  },
  {
    version: 1, id: 'around-the-rock', title: 'Around the rock',
    instructions: 'The direct route is blocked. Go around the rocks and through the gap in the wall to reach the flag.',
    start: { col: 4, row: 10 }, heading: 0, finish: { col: 10, row: 10 },
    obstacles: [{ col: 7, row: 9 }, { col: 7, row: 10 }, { col: 7, row: 11 }],
    walls: [9, 10, 11, 12].map(row => ({ col: 9, row, orientation: 'vertical' })),
  },
  {
    version: 1, id: 'repeat-the-stairs', title: 'Repeat the stairs',
    instructions: 'Climb three stair steps to the flag: up two cells, right two cells, then face up again. Can you use repeat?',
    start: { col: 3, row: 12 }, heading: 0, finish: { col: 9, row: 6 },
    obstacles: [{ col: 5, row: 12 }, { col: 7, row: 10 }, { col: 9, row: 8 }],
    walls: [],
  },
]
