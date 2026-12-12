import { MAX_SOURCE_LENGTH } from './protocol'

export interface LogoLibrary {
  name: string
  code: string
}

export function isLogoLibrary(value: unknown): value is LogoLibrary {
  return !!value && typeof value === 'object' &&
    'name' in value && typeof value.name === 'string' && value.name.length > 0 && value.name.length <= 255 &&
    'code' in value && typeof value.code === 'string' &&
    value.code.length <= MAX_SOURCE_LENGTH && !value.code.includes('\0')
}

export function programSource(source: string, libraries: readonly LogoLibrary[] = []): string {
  return [...libraries.map(library => library.code), source].join('\n\n')
}

export function withLibraries(current: readonly LogoLibrary[], imported: readonly LogoLibrary[]): LogoLibrary[] {
  const result = new Map(current.map(library => [library.name, library]))
  for (const library of imported) {
    result.delete(library.name)
    result.set(library.name, library)
  }
  return [...result.values()]
}
