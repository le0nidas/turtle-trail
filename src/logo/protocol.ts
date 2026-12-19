import type { LogoLibrary } from './libraries'
import type { Exercise } from '../exercises/model'

export const STAGE_SIZE = 640
export const MAX_SOURCE_LENGTH = 40_000
export const MAX_FRAMES = 25_000
export const MAX_CHECKPOINTS = 100_000
export const MAX_OUTPUT_LENGTH = 8_000
export const BATCH_SIZE = 32
export const MAX_COMPUTE_MS = 10_000
export const MAX_RUN_MS = 120_000

export interface TurtleState {
  x: number
  y: number
  heading: number
  penDown: boolean
  visible: boolean
  color: string
  width: number
  background: string
}

export interface Segment {
  x1: number
  y1: number
  x2: number
  y2: number
  color: string
  width: number
}

export interface TurtleFrame {
  state: TurtleState
  lines: Segment[]
  clear?: boolean
}

export interface Scene {
  segments: Segment[]
  turtle: TurtleState
}

export const initialTurtle = (): TurtleState => ({
  x: 0, y: 0, heading: 0, penDown: true, visible: true,
  color: '#28644f', width: 2, background: '#ffffff',
})

export const initialScene = (): Scene => ({ segments: [], turtle: initialTurtle() })

export type WorkerInput =
  | { type: 'run'; runId: number; source: string; libraries?: LogoLibrary[]; exercise?: Exercise }
  | { type: 'ack'; runId: number }

export type WorkerOutput =
  | { type: 'batch'; runId: number; frames: TurtleFrame[] }
  | { type: 'output'; runId: number; text: string }
  | { type: 'done'; runId: number }
  | { type: 'error'; runId: number; message: string; hint: string }

export interface LogoIssue {
  message: string
  hint: string
}

export function applyFrames(scene: Scene, frames: TurtleFrame[]): Scene {
  let segments = [...scene.segments]
  let turtle = scene.turtle
  for (const frame of frames) {
    if (frame.clear) segments = []
    if (frame.lines.length) segments.push(...frame.lines)
    turtle = frame.state
  }
  return { segments, turtle }
}
