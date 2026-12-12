import type { Completion, CompletionContext, CompletionResult } from '@codemirror/autocomplete'
import type { Translate } from '../i18n'
import { commands, supportedNames } from './catalog'
import type { LogoLibrary } from './libraries'

function procedureCompletions(sources: readonly { code: string; isLibrary?: boolean }[]): Completion[] {
  const procedures = new Map<string, Completion>()
  const headers = /^[ \t]*to[ \t]+([a-z_][\w.?]*)(?=[\s;]|$)[^;\r\n]*(?:;([^\r\n]*))?/gim
  for (const { code, isLibrary } of sources) {
    for (const match of code.matchAll(headers)) {
      const label = match[1]
      const name = label.toLowerCase()
      if (supportedNames.has(name)) continue
      if (isLibrary && name.startsWith('_') && name.length > 1) continue
      const description = match[2]?.trim() || undefined
      procedures.set(name, { label, type: 'function custom', detail: description, info: description })
    }
  }
  return [...procedures.values()]
}

export function completeLogo(context: CompletionContext, t: Translate, libraries: readonly LogoLibrary[] = []): CompletionResult | null {
  const word = context.matchBefore(/[\w.?]*/)
  if (!word || (!context.explicit && word.from === word.to)) return null
  return {
    from: word.from,
    validFor: /^[\w.?]*$/,
    options: [
      ...commands.flatMap(command => [command.name, ...command.aliases].map(label => ({
        label, type: 'function', detail: t(command.syntax), info: t(command.description),
      }))),
      ...procedureCompletions([
        ...libraries.map(library => ({ code: library.code, isLibrary: true })),
        { code: context.state.doc.toString() },
      ]),
      { label: 'end', type: 'keyword', info: t('Finish a new command recipe.') },
    ],
  }
}
