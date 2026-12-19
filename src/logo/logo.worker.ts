import { BATCH_SIZE } from './protocol'
import type { TurtleFrame, WorkerInput, WorkerOutput } from './protocol'
import { createRuntime, friendlyError } from './runtime'
import type { LogoLibrary } from './libraries'
import type { Exercise } from '../exercises/model'

const scope = globalThis as unknown as {
  postMessage(message: WorkerOutput): void
  onmessage: ((event: MessageEvent<WorkerInput>) => void) | null
}

let acknowledge: (() => void) | null = null
let currentRun: number | null = null

scope.onmessage = (event: MessageEvent<WorkerInput>) => {
  const message = event.data
  if (message.type === 'ack') {
    if (message.runId === currentRun) {
      acknowledge?.()
      acknowledge = null
    }
    return
  }
  if (currentRun !== null) return
  currentRun = message.runId
  void execute(message.runId, message.source, message.libraries, message.exercise)
}

async function execute(runId: number, source: string, libraries: LogoLibrary[] = [], exercise?: Exercise) {
  let frames: TurtleFrame[] = []
  let output = ''
  const post = (message: WorkerOutput) => scope.postMessage(message)
  const flush = async () => {
    if (output) {
      post({ type: 'output', runId, text: output })
      output = ''
    }
    if (!frames.length) return
    const waiting = new Promise<void>(resolve => { acknowledge = resolve })
    post({ type: 'batch', runId, frames })
    frames = []
    await waiting
  }
  try {
    const runtime = createRuntime({
      exercise,
      onFrame(frame) { frames.push(frame) },
      onOutput(text) { output += text },
      async checkpoint() {
        if (frames.length >= BATCH_SIZE || output.length >= 1024) await flush()
      },
    })
    await runtime.run(source, libraries)
    await flush()
    post({ type: 'done', runId })
  } catch (error) {
    await flush()
    post({ type: 'error', runId, ...friendlyError(error) })
  }
}
