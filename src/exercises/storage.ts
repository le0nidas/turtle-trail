import { isExercise } from './model'
import type { Exercise } from './model'
import { MAX_SOURCE_LENGTH } from '../logo/protocol'

export const EXERCISE_STORAGE_KEY = 'turtle-trail.exercises.v1'
export interface ExerciseWorkspace {
  version: 1
  exercises: Exercise[]
  draft: Exercise | null
  attempts?: Record<string, string>
}
export function loadExercises(): ExerciseWorkspace {
  try {
    const value = JSON.parse(localStorage.getItem(EXERCISE_STORAGE_KEY) ?? 'null')
    if (value?.version === 1 && Array.isArray(value.exercises) && value.exercises.length <= 100 &&
      value.exercises.every(isExercise) && new Set(value.exercises.map((exercise: Exercise) => exercise.id)).size === value.exercises.length &&
      (value.draft === null || isExercise(value.draft))) {
      const attempts: unknown = value.attempts
      return {
        version: 1, exercises: value.exercises, draft: value.draft,
        ...(attempts && typeof attempts === 'object' && !Array.isArray(attempts) &&
          Object.keys(attempts).length <= 200 &&
          Object.entries(attempts).every(([key, code]) => key.length <= 100 && typeof code === 'string' && code.length <= MAX_SOURCE_LENGTH)
          ? { attempts: attempts as Record<string, string> } : {}),
      }
    }
  } catch { /* Exercises still work without browser storage. */ }
  return { version: 1, exercises: [], draft: null }
}
export function saveExercises(workspace: ExerciseWorkspace): boolean {
  try {
    localStorage.setItem(EXERCISE_STORAGE_KEY, JSON.stringify(workspace))
    return true
  } catch { return false }
}
