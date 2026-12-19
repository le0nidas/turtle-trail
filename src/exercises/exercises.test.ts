import { afterEach, describe, expect, it, vi } from 'vitest'
import { atFinish, blankExercise, cellCenter, exerciseScene, isExercise, parseExercise, worldCell } from './model'
import type { Exercise } from './model'
import { collision } from './geometry'
import { starterExercises } from './catalog'
import { EXERCISE_STORAGE_KEY, loadExercises, saveExercises } from './storage'
import { createRuntime, friendlyError } from '../logo/runtime'
import type { TurtleFrame } from '../logo/protocol'
import { edgeWall, placePiece } from './edit'
import { greek } from '../translations'

function setup(exercise: Exercise = starterExercises[0]) {
  const frames: TurtleFrame[] = []
  return { ...createRuntime({ exercise, onFrame: frame => frames.push(frame), onOutput() {} }), frames }
}

afterEach(() => vi.unstubAllGlobals())

describe('exercise definitions', () => {
  it('translates the starter collection', () => {
    for (const exercise of starterExercises) {
      expect(Object.hasOwn(greek, exercise.title)).toBe(true)
      expect(Object.hasOwn(greek, exercise.instructions)).toBe(true)
    }
  })
  it('round trips every cell between grid and Logo coordinates', () => {
    for (let row = 0; row < 16; row++) for (let col = 0; col < 16; col++) {
      expect(worldCell(cellCenter({ col, row }))).toEqual({ col, row })
    }
    expect(cellCenter({ col: 0, row: 0 })).toEqual({ x: -300, y: 300 })
    expect(exerciseScene(starterExercises[0]).turtle).toMatchObject({ x: -20, y: -180, heading: 0 })
  })

  it('validates and round trips blank and starter exercises', () => {
    for (const exercise of [blankExercise(), ...starterExercises]) {
      expect(isExercise(exercise)).toBe(true)
      expect(parseExercise(JSON.stringify(exercise))).toEqual(exercise)
    }
  })

  it.each([
    { version: 2 }, { title: '' }, { title: 'a'.repeat(81) }, { instructions: 'a'.repeat(2001) },
    { heading: -1 }, { heading: 360 }, { heading: Infinity },
    { start: { col: 16, row: 0 } }, { finish: starterExercises[0].start },
    { obstacles: [starterExercises[0].start] }, { obstacles: [starterExercises[0].finish] },
    { obstacles: [{ col: 1, row: 1 }, { col: 1, row: 1 }] },
    { walls: [{ col: 16, row: 16, orientation: 'horizontal' }] },
    { walls: [{ col: 0, row: 0, orientation: 'diagonal' }] },
    { walls: [{ col: 0, row: 0, orientation: 'vertical' }, { col: 0, row: 0, orientation: 'vertical' }] },
  ])('rejects malformed or overlapping exercise data: %o', change => {
    expect(isExercise({ ...starterExercises[0], ...change })).toBe(false)
  })

  it('rejects invalid or oversized JSON', () => {
    for (const source of ['null', '{', '{}', ' '.repeat(100_001)]) expect(() => parseExercise(source)).toThrow()
  })

  it('ignores unknown imported fields', () => {
    expect(parseExercise(JSON.stringify({ ...starterExercises[0], extra: true }))).not.toHaveProperty('extra')
  })
})

describe('board editing', () => {
  it('keeps start and finish unique and prevents marker/obstacle overlap', () => {
    const exercise = blankExercise()
    expect(placePiece(exercise, 'obstacle', exercise.start, 'top')).toBe(exercise)
    expect(placePiece(exercise, 'start', exercise.finish, 'top')).toBe(exercise)
    const blocked = placePiece(exercise, 'obstacle', { col: 1, row: 1 }, 'top')
    expect(placePiece(blocked, 'finish', { col: 1, row: 1 }, 'top')).toBe(blocked)
    const moved = placePiece(blocked, 'start', { col: 2, row: 2 }, 'top')
    expect(moved.start).toEqual({ col: 2, row: 2 })
    expect(isExercise(moved)).toBe(true)
  })
  it('canonicalizes shared wall edges, avoids duplicates and erases precisely', () => {
    const exercise = blankExercise()
    expect(edgeWall({ col: 1, row: 1 }, 'right')).toEqual(edgeWall({ col: 2, row: 1 }, 'left'))
    expect(edgeWall({ col: 1, row: 1 }, 'bottom')).toEqual(edgeWall({ col: 1, row: 2 }, 'top'))
    const wall = placePiece(exercise, 'vertical', { col: 1, row: 1 }, 'right')
    expect(placePiece(wall, 'vertical', { col: 2, row: 1 }, 'left')).toBe(wall)
    const obstacle = placePiece(wall, 'obstacle', { col: 1, row: 1 }, 'top')
    expect(placePiece(obstacle, 'erase', { col: 1, row: 1 }, 'right')).toEqual(exercise)
  })
})

describe('exercise geometry', () => {
  const exercise: Exercise = {
    ...starterExercises[0], start: { col: 2, row: 8 }, finish: { col: 12, row: 8 },
    obstacles: [{ col: 8, row: 8 }],
    walls: [{ col: 4, row: 8, orientation: 'vertical' }, { col: 2, row: 6, orientation: 'horizontal' }],
  }
  it('checks whole paths for walls, obstacles and boundaries', () => {
    expect(collision(exercise, cellCenter(exercise.start), cellCenter({ col: 6, row: 8 }))).toBe('wall')
    expect(collision(exercise, cellCenter(exercise.start), cellCenter({ col: 2, row: 4 }))).toBe('wall')
    expect(collision(exercise, cellCenter({ col: 7, row: 8 }), cellCenter({ col: 12, row: 8 }))).toBe('obstacle')
    expect(collision(exercise, cellCenter(exercise.start), { x: -321, y: 0 })).toBe('boundary')
    expect(collision(exercise, cellCenter(exercise.start), { x: -320, y: 0 })).toBe('boundary')
  })
  it('blocks diagonal corner cuts and movement along barriers', () => {
    expect(collision(exercise, cellCenter({ col: 7, row: 8 }), cellCenter({ col: 8, row: 7 }))).toBe('obstacle')
    expect(collision(exercise, { x: -160, y: 0 }, { x: -160, y: -40 })).toBe('wall')
  })
  it('allows unobstructed travel, turns and zero-distance moves', () => {
    expect(collision(exercise, cellCenter(exercise.start), cellCenter({ col: 2, row: 7 }))).toBeNull()
    expect(collision(exercise, cellCenter(exercise.start), cellCenter(exercise.start))).toBeNull()
  })
  it('reports the first barrier rather than the first type checked', () => {
    const board = starterExercises[2]
    expect(collision(board, cellCenter(board.start), cellCenter(board.finish))).toBe('obstacle')
    expect(collision(board, cellCenter(board.start), { x: 1000, y: cellCenter(board.start).y })).toBe('obstacle')
  })
})

describe('exercise runtime', () => {
  it.each([
    ['forward 160', 0],
    ['fd 120 rt 90 fd 160', 1],
    ['fd 80 rt 90 fd 240 rt 90 fd 80', 2],
    ['repeat 3 [fd 80 rt 90 fd 80 lt 90]', 3],
  ])('solves starter %s', async (solution, index) => {
    const runtime = setup(starterExercises[index])
    await runtime.run(solution)
    expect(atFinish(starterExercises[index], runtime.turtle.state)).toBe(true)
  })

  it.each(['fd 160', 'pu fd 160', 'setxy -20 -20', 'seth 180 bk 160'])('blocks long movement through a wall: %s', async source => {
    const exercise: Exercise = { ...starterExercises[0], walls: [{ col: 7, row: 10, orientation: 'horizontal' }] }
    const runtime = setup(exercise)
    await expect(runtime.run(source)).rejects.toThrow('wall')
    expect(runtime.turtle.position).toEqual([-20, -180])
    expect(runtime.frames.flatMap(frame => frame.lines)).toHaveLength(0)
  })

  it('does not wrap, even with the pen up', async () => {
    const runtime = setup()
    await expect(runtime.run('pu fd 1000')).rejects.toThrow('edge')
    expect(runtime.turtle.position).toEqual([-20, -180])
  })

  it('uses the exercise start and heading for home and clearscreen', async () => {
    const runtime = setup({ ...starterExercises[0], heading: 90 })
    await runtime.run('fd 40 rt 90 home')
    expect(runtime.turtle.state).toMatchObject({ x: -20, y: -180, heading: 90 })
    await runtime.run('fd 40 rt 90 cs')
    expect(runtime.turtle.state).toMatchObject({ x: -20, y: -180, heading: 90 })
    expect(runtime.frames.at(-1)?.clear).toBe(true)
  })

  it('checks the home path and keeps obstacles after clearscreen', async () => {
    const exercise: Exercise = { ...starterExercises[0], obstacles: [{ col: 8, row: 12 }] }
    const runtime = setup(exercise)
    await runtime.run('fd 80 rt 90 fd 80 rt 90 fd 80')
    await expect(runtime.run('home')).rejects.toThrow('obstacle')
    await runtime.run('cs')
    await expect(runtime.run('rt 90 fd 160')).rejects.toThrow('obstacle')
  })

  it('requires the final position to be in the finish cell', async () => {
    const runtime = setup()
    await runtime.run('fd 240')
    expect(atFinish(starterExercises[0], runtime.turtle.state)).toBe(false)
    expect(friendlyError(new Error('A wall is blocking the turtle.')).hint).toContain('not made')
  })
})

describe('exercise persistence', () => {
  it('stores a separate workspace and validates it on load', () => {
    const workspace = { version: 1 as const, exercises: [starterExercises[0]], draft: starterExercises[1] }
    const setItem = vi.fn()
    vi.stubGlobal('localStorage', { setItem, getItem: () => JSON.stringify(workspace) })
    expect(saveExercises(workspace)).toBe(true)
    expect(setItem).toHaveBeenCalledWith(EXERCISE_STORAGE_KEY, JSON.stringify(workspace))
    expect(loadExercises()).toEqual(workspace)
  })
  it('rejects corrupt saved boards and duplicate ids', () => {
    for (const value of ['{', JSON.stringify({ version: 1, exercises: [{ version: 1 }], draft: null }),
      JSON.stringify({ version: 1, exercises: [starterExercises[0], starterExercises[0]], draft: null })]) {
      vi.stubGlobal('localStorage', { getItem: () => value })
      expect(loadExercises().exercises).toEqual([])
    }
  })
  it('gracefully handles unavailable storage', () => {
    vi.stubGlobal('localStorage', { getItem() { throw Error() }, setItem() { throw Error() } })
    expect(loadExercises()).toEqual({ version: 1, exercises: [], draft: null })
    expect(saveExercises({ version: 1, exercises: [], draft: null })).toBe(false)
  })
})
