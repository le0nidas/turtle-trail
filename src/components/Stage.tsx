import { useEffect, useRef, useState } from 'react'
import { Download, Grid2X2, Maximize2, Minimize2, RotateCcw } from 'lucide-react'
import { STAGE_SIZE } from '../logo/protocol'
import type { Scene } from '../logo/protocol'
import { downloadBlob, renderScene, safeFilename } from '../logo/render'
import type { RunStatus } from '../hooks/useRunner'
import { Turtle } from './Turtle'

interface Props {
  scene: Scene
  status: RunStatus
  title: string
  speed: number
  onSpeed(speed: number): void
  onReset(): void
  onMessage(message: string): void
}

export function Stage({ scene, status, title, speed, onSpeed, onReset, onMessage }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [grid, setGrid] = useState(true)
  const [expanded, setExpanded] = useState(false)
  useEffect(() => {
    if (canvas.current && !renderScene(canvas.current, scene, grid)) onMessage('Your browser could not create a drawing canvas.')
  }, [scene, grid, onMessage])
  useEffect(() => {
    if (!expanded) return
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') setExpanded(false) }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [expanded])

  const download = () => {
    const image = document.createElement('canvas')
    image.width = image.height = STAGE_SIZE * 2
    if (!renderScene(image, scene)) {
      onMessage('The picture could not be saved. Try downloading your code instead.')
      return
    }
    image.toBlob(blob => {
      if (blob) {
        downloadBlob(blob, `${safeFilename(title)}.png`)
        onMessage('Your masterpiece is on its way! The picture has no grid or turtle.')
      } else onMessage('The picture could not be saved. Please try again.')
    }, 'image/png')
  }
  const { turtle } = scene
  return (
    <section className={`panel stage-panel ${expanded ? 'stage-expanded' : ''}`} aria-labelledby="stage-title">
      <header className="panel-header">
        <div className="panel-heading"><span className="panel-step">02</span><h2 id="stage-title">Your canvas</h2></div>
        <div className="icon-actions">
          <button className={`icon-button ${grid ? 'is-active' : ''}`} onClick={() => setGrid(!grid)} aria-label="Toggle canvas grid" aria-pressed={grid} title="Show or hide grid"><Grid2X2 size={17} /></button>
          <button className="icon-button" onClick={() => setExpanded(!expanded)} aria-label={expanded ? 'Shrink canvas' : 'Expand canvas'} aria-expanded={expanded} title={expanded ? 'Shrink canvas' : 'Expand canvas'}>{expanded ? <Minimize2 size={17} /> : <Maximize2 size={17} />}</button>
        </div>
      </header>
      <div className="stage-surface">
        <div className="canvas-label"><span className={status === 'running' ? 'live-dot drawing' : 'live-dot'} />{status === 'running' ? 'Turtle at work' : status === 'done' ? 'Look what you made!' : 'A little space for big ideas'}</div>
        <div className="canvas-viewport"><div className="canvas-square" data-testid="stage" data-segments={scene.segments.length}>
          <canvas ref={canvas} width={STAGE_SIZE * 2} height={STAGE_SIZE * 2} role="img" aria-label={`Turtle drawing with ${scene.segments.length} line segments. Turtle at x ${Math.round(turtle.x)}, y ${Math.round(turtle.y)}, heading ${Math.round(turtle.heading)} degrees.`}>Your turtle drawing appears here.</canvas>
          {turtle.visible && <div className="stage-turtle" style={{ left: `${50 + turtle.x / STAGE_SIZE * 100}%`, top: `${50 - turtle.y / STAGE_SIZE * 100}%`, transform: `translate(-50%, -50%) rotate(${turtle.heading}deg)` }}><Turtle /></div>}
          {scene.segments.length === 0 && status === 'ready' && <div className="canvas-invitation"><span>Your next adventure starts here.</span><span>Press <strong>Run code</strong> to wake up your turtle.</span></div>}
          <span className="axis-label north">+ y</span><span className="axis-label east">+ x</span>
        </div></div>
        <div className="canvas-coordinates"><span>x <b data-testid="turtle-x">{Math.round(turtle.x)}</b></span><span>y <b data-testid="turtle-y">{Math.round(turtle.y)}</b></span><span>direction <b>{Math.round(turtle.heading)}°</b></span><span className="pen-indicator"><i style={{ backgroundColor: turtle.color }} />pen {turtle.penDown ? 'down' : 'up'}</span></div>
      </div>
      <footer className="stage-controls">
        <label className="speed-control"><span>Take it</span><select aria-label="Drawing speed" value={speed} onChange={event => onSpeed(Number(event.target.value))}><option value={1}>nice & slow</option><option value={2}>at a steady pace</option><option value={3}>super speedy</option></select></label>
        <div className="stage-footer-actions">
          <button className="text-button" onClick={onReset} title="Clear the drawing and send the turtle home"><RotateCcw size={15} /><span>Reset</span></button>
          <button className="text-button" onClick={download}><Download size={15} /><span>Save picture</span></button>
        </div>
      </footer>
    </section>
  )
}
