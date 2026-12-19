// Test-only examples: learners start with an empty editor, not these solutions.
export const exerciseSolutions: [id: string, source: string][] = [
  ['corridor-forward', 'forward 160'],
  ['corridor-back', 'back 120'],
  ['corridor-right', 'forward 120 right 90 forward 160'],
  ['corridor-left', 'forward 120 left 90 forward 200'],
  ['corridor-slalom', 'fd 80 rt 90 fd 80 lt 90 fd 120 lt 90 fd 160 rt 90 fd 80'],
  ['corridor-heading', 'setheading 0 forward 120 setheading 90 forward 160 setheading 180 forward 80'],
  ['corridor-repeat', 'repeat 3 [fd 80 rt 90 fd 80 lt 90]'],
  ['corridor-variable', 'make "side 120 fd :side rt 90 fd :side rt 90 fd :side lt 90 fd :side'],
  ['corridor-for', 'for [distance 40 120 40] [fd :distance rt 90 fd :distance lt 90]'],
  ['corridor-procedure', 'to stair\nfd 80 rt 90 fd 120 lt 90\nend\nstair stair stair'],
]
