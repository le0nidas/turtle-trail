import { useCallback, useEffect, useRef, useState } from 'react'
import { applyFrames, MAX_COMPUTE_MS, MAX_RUN_MS } from '../logo/protocol'
import type { LogoIssue, Scene, TurtleFrame, WorkerOutput } from '../logo/protocol'
import type { LogoLibrary } from '../logo/libraries'
import { exerciseScene } from '../exercises/model'
import type { Exercise } from '../exercises/model'

export type RunStatus = 'ready' | 'running' | 'done' | 'stopped' | 'error'
interface Session {
  worker: Worker
  id: number
  animation: number
  timeout: ReturnType<typeof setTimeout>
  watchdog?: ReturnType<typeof setTimeout>
}

export function useRunner(exercise?: Exercise) {
  const [scene, setScene] = useState<Scene>(() => exerciseScene(exercise))
  const [status, setStatus] = useState<RunStatus>('ready')
  const [issue, setIssue] = useState<LogoIssue | null>(null)
  const [output, setOutput] = useState('')
  const [speed, setSpeed] = useState(2)
  const [reducedMotion, setReducedMotion] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const session = useRef<Session | null>(null)
  const epoch = useRef(0)
  const pace = useRef({ speed, reducedMotion })
  useEffect(() => { pace.current = { speed, reducedMotion } }, [speed, reducedMotion])

  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const change = () => setReducedMotion(media.matches)
    media.addEventListener('change', change)
    return () => media.removeEventListener('change', change)
  }, [])

  const dispose = useCallback(() => {
    epoch.current++
    if (!session.current) return
    session.current.worker.terminate()
    cancelAnimationFrame(session.current.animation)
    clearTimeout(session.current.timeout)
    clearTimeout(session.current.watchdog)
    session.current = null
  }, [])

  useEffect(() => dispose, [dispose])

  const stop = useCallback(() => {
    dispose()
    setStatus('stopped')
  }, [dispose])

  const reset = useCallback(() => {
    dispose()
    setScene(exerciseScene(exercise))
    setIssue(null)
    setOutput('')
    setStatus('ready')
  }, [dispose, exercise])

  const run = useCallback((source: string, libraries: LogoLibrary[] = []) => {
    dispose()
    setScene(exerciseScene(exercise))
    setOutput('')
    setIssue(null)
    setStatus('running')
    const id = epoch.current
    let worker: Worker
    const fail = (problem: LogoIssue) => {
      if (epoch.current !== id) return
      dispose()
      setIssue(problem)
      setStatus('error')
    }
    try {
      worker = new Worker(new URL('../logo/logo.worker.ts', import.meta.url), { type: 'module' })
    } catch {
      fail({ message: 'The turtle could not start.', hint: 'This browser needs Web Worker support. Try a current version of Chrome, Edge, Firefox, or Safari.' })
      return
    }
    const current: Session = {
      worker, id, animation: 0,
      timeout: setTimeout(() => fail({
        message: 'Your turtle has been drawing for two minutes.',
        hint: 'Try fewer repeats or choose the fastest drawing speed, then run again.',
      }), MAX_RUN_MS),
    }
    session.current = current
    const watch = () => {
      clearTimeout(current.watchdog)
      current.watchdog = setTimeout(() => fail({
        message: 'That program is taking a little too long to think.',
        hint: 'Try a smaller repeat count or a simpler recipe.',
      }), MAX_COMPUTE_MS + 1000)
    }
    watch()
    let committed = exerciseScene(exercise)
    const animate = (frames: TurtleFrame[]) => {
      let index = 0
      let start: number | null = null
      const tick = (now: number) => {
        if (epoch.current !== id) return
        if (start === null) start = now
        const duration = pace.current.reducedMotion || pace.current.speed === 3 ? 0 : pace.current.speed === 1 ? 240 : 90
        if (duration === 0) {
          committed = applyFrames(committed, frames.slice(index))
          index = frames.length
          setScene(committed)
        } else if (now - start >= duration) {
          committed = applyFrames(committed, [frames[index++]])
          setScene(committed)
          start = now
        } else {
          const frame = frames[index]
          const progress = (now - start) / duration
          if (!frame.clear && frame.lines.length === 1) {
            const line = frame.lines[0]
            const x = line.x1 + (line.x2 - line.x1) * progress
            const y = line.y1 + (line.y2 - line.y1) * progress
            setScene({
              turtle: { ...frame.state, x, y },
              segments: [...committed.segments, { ...line, x2: x, y2: y }],
            })
          }
        }
        if (index < frames.length) current.animation = requestAnimationFrame(tick)
        else {
          watch()
          worker.postMessage({ type: 'ack', runId: id })
        }
      }
      current.animation = requestAnimationFrame(tick)
    }
    worker.onmessage = (event: MessageEvent<WorkerOutput>) => {
      const message = event.data
      if (message.runId !== id || epoch.current !== id) return
      if (message.type === 'batch') {
        clearTimeout(current.watchdog)
        animate(message.frames)
      } else if (message.type === 'output') {
        setOutput(previous => previous + message.text)
      } else if (message.type === 'done') {
        dispose()
        setStatus('done')
      } else if (message.type === 'error') fail(message)
    }
    worker.onerror = () => fail({
      message: 'The turtle ran into a problem.',
      hint: 'Your code is safe. Try running again, or refresh the page if this keeps happening.',
    })
    worker.onmessageerror = () => fail({
      message: 'The turtle could not send back its drawing.',
      hint: 'Try running your program again.',
    })
    worker.postMessage({ type: 'run', runId: id, source, libraries, exercise })
  }, [dispose, exercise])

  return { scene, status, issue, output, speed, setSpeed, reducedMotion, run, stop, reset }
}
