import { describe, expect, it } from 'vitest'
import { readyLibraries } from './libraryCatalog'
import { isLogoLibrary } from './libraries'
import { supportedNames } from './catalog'
import { createRuntime } from './runtime'
import type { TurtleFrame } from './protocol'
import { greek } from '../translations'

function setup() {
  const frames: TurtleFrame[] = []
  const runtime = createRuntime({ onFrame: frame => frames.push(frame), onOutput() {} })
  return { ...runtime, frames }
}

describe('ready-to-use libraries', () => {
  it.each(readyLibraries)('loads $name as definitions without executing drawing instructions', async library => {
    expect(isLogoLibrary(library)).toBe(true)
    const runtime = setup()
    await runtime.run('', [library])
    expect(runtime.frames).toEqual([])
    const publicNames = runtime.interpreter.routines.keys()
      .filter(name => !supportedNames.has(name) && !(name.startsWith('_') && name.length > 1))
    expect(publicNames.sort()).toEqual(library.procedures.map(procedure => procedure.name).sort())
    expect(greek).toHaveProperty(library.title)
    expect(greek).toHaveProperty(library.description)
  })

  const shapes = readyLibraries.find(library => library.id === 'shapes')!
  it.each([
    ['rectangle', 4], ['square', 4], ['equilateral_triangle', 3],
    ['isosceles_triangle', 3], ['isosceles_trapezoid', 4], ['circle', 360],
  ])('draws %s using the catalog example', async (name, segments) => {
    const runtime = setup()
    const example = shapes.procedures.find(procedure => procedure.name === name)!.example
    await runtime.run(example, [shapes])
    expect(runtime.frames.flatMap(frame => frame.lines)).toHaveLength(segments)
    expect(runtime.turtle.state.heading).toBe(0)
  })

  it('draws a circle around the current position and returns to its center', async () => {
    const runtime = setup()
    await runtime.run('pu setxy 35 -20 pd circle 40', [shapes])
    expect(runtime.turtle.state).toMatchObject({ x: 35, y: -20, heading: 0, penDown: true })
    expect(runtime.frames.flatMap(frame => frame.lines)).toHaveLength(360)
  })
})
