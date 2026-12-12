import { examples } from './logo/catalog'
import { MAX_SOURCE_LENGTH } from './logo/protocol'
import { isLogoLibrary, programSource } from './logo/libraries'
import type { LogoLibrary } from './logo/libraries'

export const STORAGE_KEY = 'turtle-trail.workspace.v1'
export interface Workspace {
  version: 1
  title: string
  code: string
  libraries?: LogoLibrary[]
}

export function loadWorkspace(): Workspace {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const value: unknown = JSON.parse(raw)
      if (value && typeof value === 'object' && 'version' in value && value.version === 1 &&
        'code' in value && typeof value.code === 'string' && value.code.length <= MAX_SOURCE_LENGTH &&
        'title' in value && typeof value.title === 'string') {
        const libraries = 'libraries' in value && Array.isArray(value.libraries) &&
          value.libraries.every(isLogoLibrary) &&
          programSource(value.code, value.libraries).length <= MAX_SOURCE_LENGTH
          ? value.libraries : undefined
        return {
          version: 1, title: value.title.slice(0, 80), code: value.code,
          ...(libraries ? { libraries } : {}),
        }
      }
    }
  } catch { /* The editor still works when browser storage is disabled. */ }
  return { version: 1, title: 'My first masterpiece', code: examples[0].code }
}

export function saveWorkspace(workspace: Workspace): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace))
    return true
  } catch {
    return false
  }
}
