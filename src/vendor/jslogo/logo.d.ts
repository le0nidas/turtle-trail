interface Routine {
  (...args: unknown[]): unknown
  primitive?: boolean
}

interface RoutineMap {
  keys(): string[]
  get(name: string): Routine | undefined
  delete(name: string): void
}

export default class LogoInterpreter {
  constructor(turtle: object, stream: { write(...values: unknown[]): void; clear(): void })
  run(source: string): Promise<unknown>
  loadProcedures(source: string): Promise<number>
  bye(): void
  checkpoint?: () => void | Promise<void>
  routines: RoutineMap
  stack: string[]
}
