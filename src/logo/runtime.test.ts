import { describe, expect, it } from 'vitest'
import { commands, examples, searchCommands, supportedNames } from './catalog'
import { applyFrames, initialScene, MAX_SOURCE_LENGTH } from './protocol'
import type { TurtleFrame } from './protocol'
import { createRuntime, friendlyError } from './runtime'

function setup() {
  const frames: TurtleFrame[] = []
  const output: string[] = []
  const runtime = createRuntime({ onFrame: frame => frames.push(frame), onOutput: text => output.push(text) })
  return { ...runtime, frames, output }
}

describe('Logo beginner dialect', () => {
  it('draws a square, starting up and turning clockwise', async () => {
    const runtime = setup()
    await runtime.run('repeat 4 [fd 100 rt 90]')
    const scene = applyFrames(initialScene(), runtime.frames)
    expect(scene.segments).toHaveLength(4)
    expect(scene.segments[0]).toMatchObject({ x1: 0, y1: 0, x2: 0, y2: 100 })
    expect(scene.turtle).toMatchObject({ x: 0, y: 0, heading: 0 })
  })

  it('supports case-insensitive aliases, variables, arithmetic and repcount', async () => {
    const runtime = setup()
    await runtime.run('MAKE "size 10 REPEAT 3 [ FD :size * repcount RT 90 ] PR sum 20 30')
    expect(runtime.turtle.state.x).toBeCloseTo(20)
    expect(runtime.turtle.state.y).toBeCloseTo(-20)
    expect(runtime.output.join('')).toBe('50\n')
  })

  it('supports nested repeats and restores the outer repcount', async () => {
    const runtime = setup()
    await runtime.run('repeat 2 [repeat 4 [fd 10 rt 90] print repcount]')
    expect(runtime.frames.flatMap(frame => frame.lines)).toHaveLength(8)
    expect(runtime.output.join('')).toBe('1\n2\n')
  })

  it.each([
    ['1 3', '1\n2\n3\n'],
    ['3 1', '3\n2\n1\n'],
    ['1 6 2', '1\n3\n5\n'],
    ['6 1 -2', '6\n4\n2\n'],
    ['0 1 0.5', '0\n0.5\n1\n'],
    ['2 2', '2\n'],
    ['3 1 1', ''],
    ['1 3 -1', ''],
  ])('counts through for bounds [%s]', async (bounds, expected) => {
    const runtime = setup()
    await runtime.run(`FOR [i ${bounds}] [print :i]`)
    expect(runtime.output.join('')).toBe(expected)
  })

  it('uses variables and expressions in for bounds and draws with the counter', async () => {
    const runtime = setup()
    await runtime.run('make "start 10 make "limit 30 for [size :start :limit [5 + 5]] [fd :size]')
    expect(runtime.frames.flatMap(frame => frame.lines)).toHaveLength(3)
    expect(runtime.turtle.state.y).toBe(60)
  })

  it('nests for loops inside repeats without changing repcount', async () => {
    const runtime = setup()
    await runtime.run('repeat 2 [for [i 1 2] [for [j 2 1] [print :i * :j]] print repcount]')
    expect(runtime.output.join('')).toBe('2\n1\n4\n2\n1\n2\n1\n4\n2\n2\n')
  })

  it.each(['for', 'for [] []', 'for [i 1] []', 'for "i []', 'for [i 1 3] [fd 10'])('rejects malformed for loops: %s', async source => {
    await expect(setup().run(source)).rejects.toBeDefined()
  })

  it.each(['for [i 1 1000000] []', 'for [i 1 3 0] []'])('bounds runaway for loops: %s', async source => {
    await expect(setup().run(source)).rejects.toThrow('execution limit')
  })

  it.each([
    ['sin 0', 0], ['sin 30', 0.5], ['SIN 90', 1], ['sin (0 - 90)', -1], ['sin 450', 1],
    ['cos 0', 1], ['cos 60', 0.5], ['COS 90', 0], ['cos 180', -1], ['cos (0 - 60)', 0.5],
    ['(sin 30)', 0.5], ['cos(60)', 0.5],
  ])('evaluates %s in degrees', async (expression, expected) => {
    const runtime = setup()
    await runtime.run(`print ${expression}`)
    expect(Number(runtime.output.join('').trim())).toBeCloseTo(expected)
  })

  it('uses sine and cosine with variables, arithmetic, and drawing commands', async () => {
    const runtime = setup()
    await runtime.run('make "angle 30 setxy 100 * (cos :angle) 100 * (sin :angle)')
    expect(runtime.turtle.state.x).toBeCloseTo(100 * Math.sqrt(3) / 2)
    expect(runtime.turtle.state.y).toBeCloseTo(50)
  })

  it.each(['sin', 'cos', 'sin "hello', 'cos [60]'])('rejects invalid trigonometric inputs: %s', async source => {
    await expect(setup().run(`print ${source}`)).rejects.toBeDefined()
  })

  it.each([
    ['', 0, 0],
    ['setxy 80 60', 80, 60],
    ['setxy -80 -60', -80, -60],
    ['setxy 10.5 -20.25', 10.5, -20.25],
    ['fd 400', 0, -240],
    ['fd 100 home', 0, 0],
    ['fd 100 cs', 0, 0],
    ['fd 30 clean', 0, 30],
  ])('reports the current position after "%s" without changing the turtle', async (source, x, y) => {
    const runtime = setup()
    await runtime.run(source)
    const before = { ...runtime.turtle.state }
    const frameCount = runtime.frames.length
    await runtime.run('print POS print XCOR print YCOR')
    expect(runtime.output.join('')).toBe(`${x} ${y}\n${x}\n${y}\n`)
    expect(runtime.turtle.state).toEqual(before)
    expect(runtime.frames).toHaveLength(frameCount)
  })

  it('saves a position snapshot and uses coordinate queries as values', async () => {
    const runtime = setup()
    await runtime.run('setxy 80 -60 make "saved pos make "saved_x xcor make "saved_y ycor fd 10 print :saved print :saved_x print :saved_y setxy :saved_x :saved_y print pos')
    expect(runtime.output.join('')).toBe('80 -60\n80\n-60\n80 -60\n')
    expect(runtime.turtle.state).toMatchObject({ x: 80, y: -60 })
  })

  it('reads the current position from imported library functions', async () => {
    const runtime = setup()
    await runtime.run('setxy 5 -10 report_position', [{
      name: 'position.logo', code: 'to report_position\nprint pos\nprint xcor\nprint ycor\nend',
    }])
    expect(runtime.output.join('')).toBe('5 -10\n5\n-10\n')
  })

  it('defines procedures with inputs without dynamic JavaScript evaluation', async () => {
    const runtime = setup()
    await runtime.run('to square :size repeat 4 [fd :size rt 90] end square 30')
    expect(runtime.frames.flatMap(frame => frame.lines)).toHaveLength(4)
  })

  it('supports zero-argument and multi-argument procedures', async () => {
    const runtime = setup()
    await runtime.run('to turn rt 90 end to walk :a :b fd :a + :b end turn walk 20 30')
    expect(runtime.turtle.state.x).toBeCloseTo(50)
    expect(runtime.turtle.state.y).toBe(0)
  })

  it('lifts the pen and distinguishes clean from clearscreen', async () => {
    const runtime = setup()
    await runtime.run('fd 30 pu fd 20 pd clean')
    let scene = applyFrames(initialScene(), runtime.frames)
    expect(scene.segments).toHaveLength(0)
    expect(scene.turtle.y).toBe(50)
    await runtime.run('cs')
    scene = applyFrames(initialScene(), runtime.frames)
    expect(scene.turtle.y).toBe(0)
  })

  it('wraps a line at an edge without drawing across the middle', async () => {
    const runtime = setup()
    await runtime.run('fd 400')
    const lines = runtime.frames.flatMap(frame => frame.lines)
    expect(lines).toHaveLength(2)
    expect(lines[0].y2).toBe(320)
    expect(lines[1].y1).toBe(-320)
    expect(runtime.turtle.state.y).toBeCloseTo(-240)
  })

  it('wraps correctly from an exact corner in either direction', async () => {
    const runtime = setup()
    await runtime.run('pu setxy 320 320 seth 45 fd 100')
    expect(runtime.turtle.state.x).toBeCloseTo(-320 + Math.SQRT1_2 * 100)
    expect(runtime.turtle.state.y).toBeCloseTo(-320 + Math.SQRT1_2 * 100)
    await runtime.run('bk 100')
    expect(runtime.turtle.state.x).toBeCloseTo(-320)
    expect(runtime.turtle.state.y).toBeCloseTo(-320)
  })

  it('only exposes cataloged primitives', () => {
    const runtime = setup()
    expect(new Set(runtime.interpreter.routines.keys())).toEqual(supportedNames)
  })

  it.each(['readword', 'forever [fd 10]', 'array 999999999', 'run [fd 10]', 'fetch "url'])('rejects unsupported primitives: %s', async source => {
    await expect(setup().run(source)).rejects.toMatchObject({ message: expect.stringContaining("Don't know how") })
  })

  it.each(['fd', 'repeat 4 [fd 20', 'to square fd 20', 'fd :missing'])('reports malformed programs: %s', async source => {
    await expect(setup().run(source)).rejects.toBeDefined()
  })

  it.each(['fd 1e100', 'fd 0 / 0', 'setpensize 0', 'setpensize 41', 'setpencolor "notacolor'])('rejects invalid drawing arguments: %s', async source => {
    await expect(setup().run(source)).rejects.toBeDefined()
  })

  it('bounds empty repeats, recursive programs, printed output and source size', async () => {
    await expect(setup().run('repeat 1000000 []')).rejects.toThrow('execution limit')
    await expect(setup().run('to recurse recurse end recurse')).rejects.toThrow('recursion limit')
    await expect(setup().run('repeat 10000 [print [hello world]]')).rejects.toThrow('printing too much')
    await expect(setup().run(' '.repeat(MAX_SOURCE_LENGTH + 1))).rejects.toThrow('too long')
  })

  it('awaits backpressure before executing more turtle commands', async () => {
    const frames: TurtleFrame[] = []
    let unblock: (() => void) | undefined
    let held = false
    const runtime = createRuntime({
      onFrame: frame => frames.push(frame), onOutput() {},
      async checkpoint() {
        if (frames.length === 1 && !held) {
          held = true
          await new Promise<void>(resolve => { unblock = resolve })
        }
      },
    })
    const pending = runtime.run('fd 10 fd 20')
    for (let i = 0; i < 30 && !held; i++) await Promise.resolve()
    expect(held).toBe(true)
    expect(frames).toHaveLength(1)
    unblock?.()
    await pending
    expect(frames).toHaveLength(2)
  })
})

describe('Logo libraries', () => {
  it('loads definitions without drawing or printing, then calls them from the main program', async () => {
    const runtime = setup()
    const libraries = [{ name: 'shapes.logo', code: 'to my_func :size ; A reusable step\nprint :size\nfd :size\nend' }]
    await runtime.run('; No calls yet', libraries)
    expect(runtime.frames).toEqual([])
    expect(runtime.output).toEqual([])
    await runtime.run('my_func 25', libraries)
    expect(runtime.turtle.state.y).toBe(25)
    expect(runtime.output.join('')).toBe('25\n')
  })

  it('supports cross-library calls and case-insensitive override order', async () => {
    const libraries = [
      { name: 'first.logo', code: 'TO walk :size\nhelper :size\nEND\nto helper :size\nfd 1\nend' },
      { name: 'second.logo', code: 'to HELPER :size\nfd :size\nend' },
    ]
    const runtime = setup()
    await runtime.run('walk 20', libraries)
    expect(runtime.turtle.state.y).toBe(20)
    await runtime.run('to helper :size\nfd :size * 2\nend\nwalk 20', libraries)
    expect(runtime.turtle.state.y).toBe(60)
  })

  it.each([
    'fd 100',
    'print "hello',
    'repeat 100000000 []',
    'to step\nfd 10\nend\nstep',
    'make "size 20',
    '[to fake end]',
  ])('rejects top-level instructions without running them: %s', async code => {
    const runtime = setup()
    await expect(runtime.run('fd 5', [{ name: 'bad.logo', code }])).rejects.toThrow('Library “bad.logo”: Libraries can only contain')
    expect(runtime.frames).toEqual([])
    expect(runtime.output).toEqual([])
  })

  it.each([
    ['to step\nfd 10', 'Expected END'],
    ['to step\nrepeat 2 [fd 10\nend', "Expected ']'"],
    ['to forward\nend', "Can't redefine primitive"],
    ['to to\nend', "Can't redefine primitive"],
    ['; only comments', 'No function definitions'],
  ])('reports library filenames for invalid definitions: %s', async (code, message) => {
    const result = setup().run('fd 5', [{ name: 'broken.logo', code }])
    await expect(result).rejects.toThrow('Library “broken.logo”:')
    await expect(result).rejects.toThrow(message)
  })

  it('uses the Logo parser for inline definitions, lists, quoted words, and comments', async () => {
    const runtime = setup()
    await runtime.run('words', [{
      name: 'words.logo',
      code: '; to fake end\nTO words print [to end] print "end END',
    }])
    expect(runtime.output.join('')).toBe('to end\nend\n')
  })

  it('rejects oversized combined programs and invalid library content before drawing', async () => {
    const runtime = setup()
    await expect(runtime.run('fd 1', [{ name: 'large.logo', code: ';'.padEnd(MAX_SOURCE_LENGTH, 'x') }])).rejects.toThrow('too long')
    await expect(runtime.run('fd 1', [{ name: 'binary.logo', code: '\0' }])).rejects.toThrow('plain-text')
    expect(runtime.frames).toEqual([])
  })

  it('keeps filename context when converting library errors to friendly messages', () => {
    expect(friendlyError(new Error('Library “shapes.logo”: TO: Expected END')).message)
      .toBe('Library “shapes.logo”: Your new command needs an end.')
  })
})

describe('reference content', () => {
  it.each(commands.map(command => [command.name, command.example]))('executes the %s command example', async (_name, code) => {
    await setup().run(code)
  })

  it.each(examples.map(example => [example.name, example.code]))('executes the %s starter project', async (_name, code) => {
    const runtime = setup()
    await runtime.run(code)
    expect(runtime.frames.flatMap(frame => frame.lines).length).toBeGreaterThan(0)
  })

  it('searches aliases, descriptions, and categories without case sensitivity', () => {
    expect(searchCommands(' FD ')[0].name).toBe('forward')
    expect(searchCommands('clockwise', 'Movement').map(command => command.name)).toContain('right')
    expect(searchCommands('pen', 'Drawing').length).toBeGreaterThan(0)
    expect(searchCommands('xyz')).toHaveLength(0)
    expect(searchCommands('forward', 'Numbers')).toHaveLength(0)
    expect(searchCommands('sine', 'Numbers').map(command => command.name)).toContain('sin')
    expect(searchCommands('cosine', 'Numbers').map(command => command.name)).toEqual(['cos'])
  })

  it('provides helpful errors without fabricated source lines', () => {
    expect(friendlyError({ message: "Don't know how to FORWAD" }).hint).toContain('forward')
    expect(friendlyError({ message: "Expected ']'" }).message).toContain('bracket')
    expect(friendlyError(new RangeError('Maximum call stack size exceeded')).hint).toContain('repeat')
  })
})
