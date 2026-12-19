import { useLanguage } from '../i18n'
import { trackControl } from '../analytics'
import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { Download, Eye, Grid2X2, Maximize2, Minimize2, RotateCcw } from 'lucide-react'
import { STAGE_SIZE } from '../logo/protocol'
import type { Scene } from '../logo/protocol'
import { downloadBlob, GRID_SPACING, renderImage, renderScene, safeFilename } from '../logo/render'
import type { RunStatus } from '../hooks/useRunner'
import { Turtle } from './Turtle'
import { DotDistance } from './DotDistance'
import { DrawingPreview } from './DrawingPreview'
import { ExerciseBoard } from '../exercises/ExerciseBoard'
import type { Exercise } from '../exercises/model'

interface Props {
  exercise?: Exercise
  scene: Scene
  previewScene: Scene | null
  previewEnabled: boolean
  onPreview(): void
  status: RunStatus
  title: string
  speed: number
  onSpeed(speed: number): void
  onReset(): void
  onMessage(message: string): void
}

export function Stage({ exercise, scene, previewScene, previewEnabled, onPreview, status, title, speed, onSpeed, onReset, onMessage }: Props) {
  const { t } = useLanguage()
  const analyticsSection = exercise ? 'exercises' : 'playground'
  const canvas = useRef<HTMLCanvasElement>(null)
  const [grid, setGrid] = useState(true)
  const [expanded, setExpanded] = useState(false)
  const [selectedDot, setSelectedDot] = useState<{ x: number, y: number } | null>(null)
  useEffect(() => {
    if (canvas.current && !renderScene(canvas.current, scene, grid, !previewEnabled)) onMessage(t("Your browser could not create a drawing canvas."))
  }, [scene, grid, previewEnabled, onMessage, t])
  useEffect(() => {
    if (!expanded) return
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') setExpanded(false) }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [expanded])

  const download = () => {
    trackControl(analyticsSection, 'picture-export')
    const image = document.createElement('canvas')
    image.width = image.height = STAGE_SIZE * 2
    if (!renderImage(image, scene)) {
      onMessage(t("The picture could not be saved. Try downloading your code instead."))
      return
    }
    image.toBlob(blob => {
      if (blob) {
        downloadBlob(blob, `${safeFilename(title)}.png`)
        onMessage(t("Your masterpiece is on its way! The picture has no grid or turtle."))
      } else onMessage(t("The picture could not be saved. Please try again."))
    }, 'image/png')
  }
  const { turtle } = scene
  const pointToDot = (event: PointerEvent<HTMLDivElement>) => {
    if (!grid) return
    const bounds = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - bounds.left) / bounds.width * STAGE_SIZE
    const y = (event.clientY - bounds.top) / bounds.height * STAGE_SIZE
    const dotX = Math.round(x / GRID_SPACING) * GRID_SPACING
    const dotY = Math.round(y / GRID_SPACING) * GRID_SPACING
    const radius = Math.min(GRID_SPACING / 2 - 1, 8 * STAGE_SIZE / bounds.width)
    const nearDot = dotX >= 0 && dotX <= STAGE_SIZE && dotY >= 0 && dotY <= STAGE_SIZE
      && Math.hypot(x - dotX, y - dotY) <= radius
    setSelectedDot(previous => nearDot
      ? previous?.x === dotX && previous.y === dotY ? previous : { x: dotX, y: dotY }
      : null)
  }
  return (
    <section className={`panel stage-panel ${expanded ? 'stage-expanded' : ''}`} aria-labelledby="stage-title">
      <header className="panel-header">
        <div className="panel-heading"><span className="panel-step">02</span><h2 id="stage-title">{t("Your canvas")}</h2></div>
        <div className="icon-actions">
          {!exercise && <button className={`icon-button ${previewEnabled ? 'is-active' : ''}`} onClick={() => { trackControl(analyticsSection, previewEnabled ? 'preview-off' : 'preview-on'); onPreview() }} aria-label={t("Toggle drawing preview")} aria-pressed={previewEnabled} title={t("Preview code after each new line without moving the turtle")}><Eye size={17} /></button>}
          <button className={`icon-button ${grid ? 'is-active' : ''}`} onClick={() => { trackControl(analyticsSection, grid ? 'grid-off' : 'grid-on'); setGrid(!grid); setSelectedDot(null) }} aria-label={t("Toggle canvas grid")} aria-pressed={grid} title={t("Show or hide grid")}><Grid2X2 size={17} /></button>
          <button className="icon-button" onClick={() => { trackControl(analyticsSection, expanded ? 'canvas-shrink' : 'canvas-expand'); setExpanded(!expanded) }} aria-label={expanded ? t("Shrink canvas") : t("Expand canvas")} aria-expanded={expanded} title={expanded ? t("Shrink canvas") : t("Expand canvas")}>{expanded ? <Minimize2 size={17} /> : <Maximize2 size={17} />}</button>
        </div>
      </header>
      <div className="stage-surface">
        <div className="canvas-label"><span className={status === 'running' ? 'live-dot drawing' : 'live-dot'} />{status === 'running' ? t("Turtle at work") : status === 'done' ? t("Look what you made!") : t("A little space for big ideas")}</div>
        <div className="canvas-viewport"><div className="canvas-square" data-testid="stage" data-segments={scene.segments.length}
          onPointerMove={pointToDot} onPointerDown={pointToDot} onPointerLeave={() => setSelectedDot(null)} onPointerCancel={() => setSelectedDot(null)}>
          <canvas ref={canvas} width={STAGE_SIZE * 2} height={STAGE_SIZE * 2} role="img" aria-label={t('Turtle drawing with {count} line segments. Turtle at x {x}, y {y}, heading {heading} degrees.', { count: scene.segments.length, x: Math.round(turtle.x), y: Math.round(turtle.y), heading: Math.round(turtle.heading) })}>{t("Your turtle drawing appears here.")}</canvas>
          {exercise && <ExerciseBoard exercise={exercise} />}
          {previewScene && <DrawingPreview scene={previewScene} />}
          {turtle.visible && <div className="stage-turtle" style={{ left: `${50 + turtle.x / STAGE_SIZE * 100}%`, top: `${50 - turtle.y / STAGE_SIZE * 100}%`, transform: `translate(-50%, -50%) rotate(${turtle.heading}deg)` }}><Turtle /></div>}
          {!exercise && !selectedDot && !previewScene?.segments.length && scene.segments.length === 0 && status === 'ready' && <div className="canvas-invitation"><span>{t("Your next adventure starts here.")}</span><span>{t("Press")} <strong>{t("Run code")}</strong> {t("to wake up your turtle.")}</span></div>}
          {!previewEnabled && <><span className="axis-label north">+ y</span><span className="axis-label east">+ x</span></>}
          {grid && selectedDot && <DotDistance turtle={turtle} dot={selectedDot} />}
        </div></div>
        {grid && <div className="grid-scale">
          <svg width="44" height="16" viewBox="0 0 44 16" aria-hidden="true">
            <path d="M6 8H38M6 4V12M38 4V12" fill="none" stroke="currentColor" />
            <circle cx="6" cy="8" r="2.5" fill="currentColor" />
            <circle cx="38" cy="8" r="2.5" fill="currentColor" />
          </svg>
          <span>{t('{steps} steps between dots', { steps: GRID_SPACING })}</span>
        </div>}
        <div className="canvas-coordinates"><span>x <b data-testid="turtle-x">{Math.round(turtle.x)}</b></span><span>y <b data-testid="turtle-y">{Math.round(turtle.y)}</b></span><span>{t("direction")} <b>{Math.round(turtle.heading)}°</b></span><span className="pen-indicator"><i style={{ backgroundColor: turtle.color }} />{t("pen")} {turtle.penDown ? t("down") : t("up")}</span></div>
      </div>
      <footer className="stage-controls">
        <label className="speed-control"><span>{t("Take it")}</span><select aria-label={t("Drawing speed")} value={speed} onChange={event => { trackControl(analyticsSection, 'speed-change'); onSpeed(Number(event.target.value)) }}><option value={1}>{t("nice & slow")}</option><option value={2}>{t("at a steady pace")}</option><option value={3}>{t("super speedy")}</option></select></label>
        <div className="stage-footer-actions">
          <button className="text-button" onClick={onReset} title={t("Clear the drawing and send the turtle home")}><RotateCcw size={15} /><span>{t("Reset")}</span></button>
          <button className="text-button" onClick={download}><Download size={15} /><span>{t("Save picture")}</span></button>
        </div>
      </footer>
    </section>
  )
}
