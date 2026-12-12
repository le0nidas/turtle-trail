import { useCallback, useEffect, useState } from 'react'
import { initialScene, MAX_COMPUTE_MS, MAX_RUN_MS } from '../logo/protocol'
import type { Scene, WorkerOutput } from '../logo/protocol'
import type { LogoLibrary } from '../logo/libraries'

interface PreviewJob { source: string; libraries: LogoLibrary[] }

export function useDrawingPreview() {
  const [enabled, setEnabled] = useState(false)
  const [job, setJob] = useState<PreviewJob | null>(null)
  const [result, setResult] = useState<{ job: PreviewJob, scene: Scene } | null>(null)
  const clear = useCallback(() => { setJob(null); setResult(null) }, [])
  const request = useCallback((source: string, libraries: LogoLibrary[]) => {
    if (enabled) { setJob({ source, libraries }); setResult(null) }
  }, [enabled])
  const toggle = (source: string, libraries: LogoLibrary[]) => {
    setEnabled(!enabled)
    setJob(enabled ? null : { source, libraries })
    setResult(null)
  }

  useEffect(() => {
    if (!enabled || !job || !job.source.trim()) return
    let worker: Worker
    try {
      worker = new Worker(new URL('../logo/logo.worker.ts', import.meta.url), { type: 'module' })
    } catch { return }
    let active = true
    let watchdog: ReturnType<typeof setTimeout>
    const scene = initialScene()
    const dispose = () => {
      active = false
      worker.terminate()
      clearTimeout(watchdog)
      clearTimeout(timeout)
    }
    const timeout = setTimeout(dispose, MAX_RUN_MS)
    const watch = () => {
      clearTimeout(watchdog)
      watchdog = setTimeout(dispose, MAX_COMPUTE_MS + 1000)
    }
    worker.onmessage = ({ data }: MessageEvent<WorkerOutput>) => {
      if (!active || data.runId !== 0) return
      if (data.type === 'batch') {
        for (const frame of data.frames) {
          if (frame.clear) scene.segments = []
          scene.segments.push(...frame.lines)
          scene.turtle = frame.state
        }
        watch()
        worker.postMessage({ type: 'ack', runId: 0 })
      } else if (data.type === 'done') {
        setResult({ job, scene })
        dispose()
      } else if (data.type === 'error') dispose()
    }
    worker.onerror = dispose
    worker.onmessageerror = dispose
    watch()
    worker.postMessage({ type: 'run', runId: 0, ...job })
    return dispose
  }, [enabled, job])

  return { enabled, toggle, request, clear, scene: enabled && result?.job === job ? result.scene : null }
}
