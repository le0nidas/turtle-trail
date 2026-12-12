import shapes from './libraries/shapes.logo?raw'
import type { LogoLibrary } from './libraries'

export interface ReadyLibrary extends LogoLibrary {
  id: string
  title: string
  description: string
  procedures: { name: string; example: string }[]
}

export const readyLibraries: ReadyLibrary[] = [{
  id: 'shapes',
  name: 'shapes.logo',
  title: 'Shapes',
  description: 'Draw rectangles, squares, triangles, trapezoids, and circles with reusable commands.',
  code: shapes,
  procedures: [
    { name: 'rectangle', example: 'rectangle 100 60' },
    { name: 'square', example: 'square 80' },
    { name: 'equilateral_triangle', example: 'equilateral_triangle 80' },
    { name: 'isosceles_triangle', example: 'isosceles_triangle 80 60' },
    { name: 'isosceles_trapezoid', example: 'isosceles_trapezoid 60 60 160' },
    { name: 'circle', example: 'circle 50' },
  ],
}]
