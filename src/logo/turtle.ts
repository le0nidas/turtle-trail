import { STAGE_SIZE, initialTurtle } from './protocol'
import type { Segment, TurtleFrame, TurtleState } from './protocol'

const COLOR_NAMES = new Set(('aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen').split(' '))

function color(value: string): string {
  const normalized = value.toLowerCase()
  if (COLOR_NAMES.has(normalized) || /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/.test(normalized)) return normalized
  throw new Error(`I don't recognize the color "${value}". Try "coral, "seagreen, or "blue.`)
}

function number(value: number, limit = 10_000): number {
  if (!Number.isFinite(value) || Math.abs(value) > limit) {
    throw new Error(`Use a number between ${-limit} and ${limit}.`)
  }
  return value
}

function mod(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor
}

export class TurtleModel {
  state: TurtleState = initialTurtle()
  private readonly emit: (frame: TurtleFrame) => void

  constructor(emit: (frame: TurtleFrame) => void) {
    this.emit = emit
  }

  private frame(lines: Segment[] = [], clear = false) {
    this.emit({ state: { ...this.state }, lines, clear })
  }

  move(distance: number) {
    number(distance)
    const radians = this.state.heading * Math.PI / 180
    this.moveTo(this.state.x + distance * Math.sin(radians), this.state.y + distance * Math.cos(radians))
  }

  private moveTo(targetX: number, targetY: number) {
    const half = STAGE_SIZE / 2
    let { x, y } = this.state
    let dx = targetX - x
    let dy = targetY - y
    const lines: Segment[] = []
    const epsilon = 1e-8
    for (let step = 0; step < 128; step++) {
      let fraction = 1
      if (dx > epsilon) fraction = Math.min(fraction, (half - x) / dx)
      if (dx < -epsilon) fraction = Math.min(fraction, (-half - x) / dx)
      if (dy > epsilon) fraction = Math.min(fraction, (half - y) / dy)
      if (dy < -epsilon) fraction = Math.min(fraction, (-half - y) / dy)
      fraction = Math.max(0, fraction)
      const nextX = x + dx * fraction
      const nextY = y + dy * fraction
      if (this.state.penDown && (Math.abs(nextX - x) > epsilon || Math.abs(nextY - y) > epsilon)) {
        lines.push({ x1: x, y1: y, x2: nextX, y2: nextY, color: this.color, width: this.penwidth })
      }
      x = nextX
      y = nextY
      if (fraction >= 1 - epsilon) break
      dx *= 1 - fraction
      dy *= 1 - fraction
      if (x >= half - epsilon && dx > 0) x = -half
      else if (x <= -half + epsilon && dx < 0) x = half
      if (y >= half - epsilon && dy > 0) y = -half
      else if (y <= -half + epsilon && dy < 0) y = half
    }
    this.state.x = Math.abs(x) < epsilon ? 0 : x
    this.state.y = Math.abs(y) < epsilon ? 0 : y
    this.frame(lines)
  }

  turn(angle: number) {
    this.heading = this.state.heading + number(angle)
  }

  home() {
    this.moveTo(0, 0)
    this.heading = 0
  }

  clear() { this.frame([], true) }

  clearscreen() {
    this.state.x = this.state.y = this.state.heading = 0
    this.frame([], true)
  }

  get position() { return [this.state.x, this.state.y] }
  set position(value: number[]) { this.moveTo(number(value[0]), number(value[1])) }
  get heading() { return this.state.heading }
  set heading(value: number) { this.state.heading = mod(number(value), 360); this.frame() }
  get pendown() { return this.state.penDown }
  set pendown(value: boolean) { this.state.penDown = value; this.frame() }
  get visible() { return this.state.visible }
  set visible(value: boolean) { this.state.visible = value; this.frame() }
  get color() { return this.state.color }
  set color(value: string) { this.state.color = color(value); this.frame() }
  get bgcolor() { return this.state.background }
  set bgcolor(value: string) { this.state.background = color(value); this.frame() }
  get penwidth() { return this.state.width }
  set penwidth(value: number) {
    if (!Number.isFinite(value) || value < 1 || value > 40) throw new Error('Choose a pen size between 1 and 40.')
    this.state.width = value
    this.frame()
  }
}
