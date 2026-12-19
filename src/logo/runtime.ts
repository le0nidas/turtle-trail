import LogoInterpreter from '../vendor/jslogo/logo.js'
import { commands, supportedNames } from './catalog'
import {
  MAX_CHECKPOINTS, MAX_COMPUTE_MS, MAX_FRAMES, MAX_OUTPUT_LENGTH, MAX_SOURCE_LENGTH,
} from './protocol'
import type { LogoIssue, TurtleFrame } from './protocol'
import { TurtleModel } from './turtle'
import { isLogoLibrary, programSource } from './libraries'
import type { LogoLibrary } from './libraries'
import { isExercise } from '../exercises/model'
import type { Exercise } from '../exercises/model'

export interface RuntimeOptions {
  exercise?: Exercise
  onFrame(frame: TurtleFrame): void
  onOutput(text: string): void
  checkpoint?(): Promise<void>
}

export function friendlyError(error: unknown): LogoIssue {
  const raw = error && typeof error === 'object' && 'message' in error ? String(error.message) : String(error)
  if (['The turtle reached the edge of the exercise.', 'A wall is blocking the turtle.', 'An obstacle is blocking the turtle.'].includes(raw)) {
    return { message: raw, hint: 'That move was not made. Try a shorter distance or a different route to the flag.' }
  }
  const library = /^Library “(.+)”: ([\s\S]*)$/.exec(raw)
  if (library) {
    const issue = friendlyError(new Error(library[2]))
    return { ...issue, message: `Library “${library[1]}”: ${issue.message}` }
  }
  const unknown = /Don't know how to ([\w.]+)/i.exec(raw)
  if (unknown) {
    const name = unknown[1].toLowerCase()
    const suggestion = commands.find(command => command.name.startsWith(name.slice(0, 3)))
    return {
      message: `Your turtle doesn't know “${name}” yet.`,
      hint: suggestion ? `Did you mean ${suggestion.name}? Find it in the command guide.` : 'Check the spelling in the command guide, or teach it a new command with to … end.',
    }
  }
  if (raw.includes("Expected ']'") || raw.includes("Unexpected ']'")) {
    return { message: 'A square bracket needs a partner.', hint: 'Put repeat instructions between one opening [ and one closing ].' }
  }
  if (/end of instructions|not enough inputs/i.test(raw)) {
    return { message: 'This command needs a little more information.', hint: 'For example, forward needs a distance: forward 100. Check the command guide for its recipe.' }
  }
  if (/expected end/i.test(raw)) {
    return { message: 'Your new command needs an end.', hint: 'Add end after the instructions in your to recipe.' }
  }
  if (/stack|recursion/i.test(raw)) {
    return { message: 'Your recipe is calling itself too many times.', hint: 'Try using repeat instead, or simplify the nested instructions.' }
  }
  return {
    message: raw.replace(/^LogoError:\s*/, ''),
    hint: /limit|too much|too many|long/i.test(raw)
      ? 'Try a smaller repeat count or a shorter program, then run it again.'
      : 'Check the command guide for an example. Your code is still here, ready to try again.',
  }
}

export function createRuntime(options: RuntimeOptions) {
  if (options.exercise && !isExercise(options.exercise)) throw new Error('Invalid exercise file.')
  let frames = 0
  let outputLength = 0
  let checkpoints = 0
  let computeTime = 0
  let lastCheck = performance.now()
  const turtle = new TurtleModel(frame => {
    if (++frames > MAX_FRAMES) throw new Error('That drawing has too many steps for one run.')
    options.onFrame(frame)
  }, options.exercise)
  const interpreter = new LogoInterpreter(turtle, {
    write(...values) {
      const text = values.map(String).join('')
      outputLength += text.length
      if (outputLength > MAX_OUTPUT_LENGTH) throw new Error('That program is printing too much for one run.')
      options.onOutput(text)
    },
    clear() { /* Text clearing is not part of the beginner dialect. */ },
  })
  for (const name of interpreter.routines.keys()) {
    if (!supportedNames.has(name.toLowerCase())) interpreter.routines.delete(name)
  }
  interpreter.checkpoint = async () => {
    const now = performance.now()
    computeTime += now - lastCheck
    if (++checkpoints > MAX_CHECKPOINTS || computeTime > MAX_COMPUTE_MS) {
      throw new Error('Your program reached the execution limit.')
    }
    if (interpreter.stack.length > 128) throw new Error('The recipe recursion limit was reached.')
    await options.checkpoint?.()
    lastCheck = performance.now()
  }
  return {
    turtle,
    interpreter,
    async run(source: string, libraries: readonly LogoLibrary[] = []) {
      if (!libraries.every(isLogoLibrary)) throw new Error('Choose a plain-text Logo library.')
      if (programSource(source, libraries).length > MAX_SOURCE_LENGTH) throw new Error('That program is too long. Keep it under 40,000 characters.')
      for (const library of libraries) {
        try {
          const count = await interpreter.loadProcedures(library.code)
          if (!count) throw new Error('No function definitions were found.')
        } catch (error) {
          const message = error && typeof error === 'object' && 'message' in error ? String(error.message) : String(error)
          throw new Error(`Library “${library.name}”: ${message}`, { cause: error })
        }
      }
      lastCheck = performance.now()
      await interpreter.run(source)
    },
  }
}
