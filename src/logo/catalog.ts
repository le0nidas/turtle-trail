export type Category = 'Movement' | 'Drawing' | 'Loops' | 'Numbers' | 'Variables'
export interface Command {
  name: string
  aliases: string[]
  category: Category
  description: string
  syntax: string
  example: string
}

function command(name: string, aliases: string[], category: Category, description: string, syntax: string, example: string): Command {
  return { name, aliases, category, description, syntax, example }
}

export const commands: Command[] = [
  command('forward', ['fd'], 'Movement', 'Move the turtle forward. Its pen leaves a trail!', 'forward distance', 'forward 100'),
  command('back', ['bk'], 'Movement', 'Move backward without changing which way you face.', 'back distance', 'back 50'),
  command('right', ['rt'], 'Movement', 'Turn clockwise. A quarter turn is 90 degrees.', 'right degrees', 'right 90'),
  command('left', ['lt'], 'Movement', 'Turn counterclockwise, ready for a new direction.', 'left degrees', 'left 90'),
  command('home', [], 'Movement', 'Go to the center and face up. Pen down? You will draw on the way.', 'home', 'home'),
  command('setxy', [], 'Movement', 'Go to a position. The center is x = 0, y = 0.', 'setxy x y', 'setxy 80 60'),
  command('pos', [], 'Movement', 'Report the turtle’s current position as a list [x y]. The center is [0 0].', 'pos', 'setxy 80 60\nprint pos'),
  command('xcor', [], 'Movement', 'Report the turtle’s current x-coordinate. Positive is right; negative is left.', 'xcor', 'setxy 80 60\nprint xcor'),
  command('ycor', [], 'Movement', 'Report the turtle’s current y-coordinate. Positive is up; negative is down.', 'ycor', 'setxy 80 60\nprint ycor'),
  command('setheading', ['seth'], 'Movement', 'Face a direction: 0 is up, 90 is right.', 'setheading degrees', 'setheading 45'),
  command('penup', ['pu'], 'Drawing', 'Lift your pen to move without leaving a line.', 'penup', 'penup\nforward 50\npendown'),
  command('pendown', ['pd'], 'Drawing', 'Put your pen down and start drawing again.', 'pendown', 'pendown\nforward 60'),
  command('setpencolor', ['setpc', 'setcolor'], 'Drawing', 'Choose a color. Put a quote before a color word, or use a number from 0 to 15.', 'setpencolor "color', 'setpencolor "coral'),
  command('setpensize', ['setwidth', 'setpw'], 'Drawing', 'Make your trail thicker or thinner. Try a size from 1 to 40.', 'setpensize size', 'setpensize 4'),
  command('setbackground', ['setbg', 'setscreencolor', 'setsc'], 'Drawing', 'Choose a new background color for your drawing.', 'setbackground "color', 'setbackground "aliceblue'),
  command('clean', [], 'Drawing', 'Erase the drawing but keep the turtle where it is.', 'clean', 'clean'),
  command('clearscreen', ['cs'], 'Drawing', 'Erase the drawing and send the turtle home. Your pen settings stay the same.', 'clearscreen', 'clearscreen'),
  command('hideturtle', ['ht'], 'Drawing', 'Hide the turtle so you can admire its artwork.', 'hideturtle', 'hideturtle'),
  command('showturtle', ['st'], 'Drawing', 'Bring your turtle back into view.', 'showturtle', 'showturtle'),
  command('repeat', [], 'Loops', 'Do the instructions inside the brackets more than once.', 'repeat times [ instructions ]', 'repeat 4 [\n  forward 100\n  right 90\n]'),
  command('for', [], 'Loops', 'Count from start to end, including the end when reached. Read the counter with a colon. The optional step changes the count; leave it out to count up or down by 1.', 'for [name start end step] [ instructions ]', 'for [size 10 100 10] [\n  forward :size\n  right 90\n]'),
  command('repcount', [], 'Loops', 'Find the current turn of a repeat, starting at 1.', 'repcount', 'repeat 20 [\n  forward repcount * 5\n  right 90\n]'),
  command('sum', [], 'Numbers', 'Add two numbers. You can also use +.', 'sum number number', 'print sum 20 30'),
  command('difference', [], 'Numbers', 'Subtract the second number from the first. Or use -.', 'difference number number', 'print difference 100 25'),
  command('product', [], 'Numbers', 'Multiply two numbers. You can also use *.', 'product number number', 'print product 5 10'),
  command('quotient', [], 'Numbers', 'Divide the first number by the second. Or use /.', 'quotient number number', 'print quotient 360 5'),
  command('sin', [], 'Numbers', 'Find the sine of an angle in degrees, not radians. The result is between -1 and 1. Try sin 90 to get 1.', 'sin degrees', 'print sin 90\nforward 100 * (sin 30)'),
  command('cos', [], 'Numbers', 'Find the cosine of an angle in degrees, not radians. The result is between -1 and 1. Try cos 0 to get 1.', 'cos degrees', 'print cos 0\nforward 100 * (cos 60)'),
  command('random', [], 'Numbers', 'Pick a random whole number from 0 up to, but not including, your number.', 'random number', 'repeat 12 [\n  forward 20 + random 60\n  right random 180\n]'),
  command('make', [], 'Variables', 'Save a value with a name. Read it later with a colon.', 'make "name value', 'make "size 80\nforward :size'),
  command('to', [], 'Variables', 'Teach your turtle a new command. Finish the recipe with end.', 'to name :input … end', 'to square :size\n  repeat 4 [ forward :size right 90 ]\nend\nsquare 80'),
  command('print', ['pr'], 'Variables', 'Write a word, number, or list in the output below your code.', 'print value', 'print [Hello, turtle!]'),
]

export const categories: Category[] = ['Movement', 'Drawing', 'Loops', 'Numbers', 'Variables']
export const supportedNames = new Set(commands.flatMap(({ name, aliases }) => [name, ...aliases]))

export function searchCommands(query: string, category: Category | 'All' = 'All', translate = (text: string) => text): Command[] {
  const normalize = (text: string) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
  const words = normalize(query).trim().split(/\s+/).filter(Boolean)
  return commands.filter(command =>
    (category === 'All' || command.category === category) &&
    words.every(word => normalize([command.name, ...command.aliases, command.description, command.syntax,
      translate(command.description), translate(command.category), translate(command.syntax)].join(' ')).includes(word)),
  )
}

export interface Example {
  id: string
  name: string
  description: string
  level: string
  color: string
  code: string
}

export const examples: Example[] = [
  {
    id: 'square', name: 'Hello, square', description: 'Your first four little steps.', level: 'Start here', color: 'green',
    code: '; My first turtle drawing\n; Four sides. Four turns. One square!\n\nsetpencolor "seagreen\nsetpensize 3\n\nrepeat 4 [\n  forward 120\n  right 90\n]\n',
  },
  {
    id: 'triangle', name: 'Three is a charm', description: 'Make a triangle with just three turns.', level: 'Beginner', color: 'peach',
    code: '; A triangle has 3 sides\n; Turn 120 degrees at each corner\n\nsetpencolor "coral\nsetpensize 3\n\nrepeat 3 [\n  forward 160\n  right 120\n]\n',
  },
  {
    id: 'star', name: 'A star is born', description: 'A little geometry, a little magic.', level: 'Beginner', color: 'yellow',
    code: '; Make your own lucky star\n\nsetpencolor "goldenrod\nsetpensize 3\n\nrepeat 5 [\n  forward 180\n  right 144\n]\n',
  },
  {
    id: 'spiral', name: 'Round & around', description: 'Watch a pattern grow, one turn at a time.', level: 'Explorer', color: 'purple',
    code: '; Each trip is a little longer!\n\nsetpencolor "mediumpurple\nsetpensize 2\n\nrepeat 60 [\n  forward repcount * 3\n  right 91\n]\n',
  },
  {
    id: 'flower', name: 'Flower power', description: 'Turn one square into a blooming garden.', level: 'Explorer', color: 'pink',
    code: '; A repeat inside a repeat\n\nsetpencolor "palevioletred\nsetpensize 2\n\nrepeat 12 [\n  repeat 4 [\n    forward 100\n    right 90\n  ]\n  right 30\n]\n',
  },
  {
    id: 'recipe', name: 'Teach your turtle', description: 'Give your favorite shape a name.', level: 'Inventor', color: 'blue',
    code: '; Teach the turtle how to draw a square\n\nto square :size\n  repeat 4 [\n    forward :size\n    right 90\n  ]\nend\n\nsetpencolor "steelblue\nsetpensize 2\n\nrepeat 8 [\n  square 40 + repcount * 12\n  right 45\n]\n',
  },
]
