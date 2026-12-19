import { useLanguage } from '../i18n'
import { trackControl } from '../analytics'
import { useState } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, BookOpen, ChevronDown, ChevronRight, CornerDownRight, Plus, Repeat2, Search, X } from 'lucide-react'
import { categories, commands, searchCommands } from '../logo/catalog'
import type { Category, Command } from '../logo/catalog'

const directionIcons: Record<string, typeof ArrowRight> = { forward: ArrowRight, back: ArrowDown, right: CornerDownRight, left: ArrowLeft, repeat: Repeat2 }
interface Props { onInsert(example: string): void; analyticsSection?: 'playground' | 'exercises' }

export function CommandGuide({ onInsert, analyticsSection = 'playground' }: Props) {
  const { t } = useLanguage()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<Category | 'All'>('All')
  const [expanded, setExpanded] = useState<string | null>('forward')
  const results = searchCommands(query, category, t)
  const groups = categories.filter(group => results.some(command => command.category === group))
  const entry = (command: Command) => {
    const isExpanded = expanded === command.name
    const Icon = directionIcons[command.name] || ChevronRight
    return (
      <div className={`command-card ${isExpanded ? 'expanded' : ''}`} key={command.name}>
        <button className="command-summary" aria-expanded={isExpanded} aria-controls={`command-${command.name}`} onClick={() => { trackControl(analyticsSection, isExpanded ? 'command-collapse' : 'command-expand'); setExpanded(isExpanded ? null : command.name) }}>
          <span className={`command-icon category-${command.category.toLowerCase()}`}><Icon size={16} /></span>
          <span className="command-name">{command.name}{command.aliases.length > 0 && <small>{command.aliases[0]}</small>}</span>
          <ChevronDown size={14} className="command-chevron" />
        </button>
        <p className="command-description">{t(command.description)}</p>
        {isExpanded && <div id={`command-${command.name}`} className="command-detail"><code>{t(command.syntax)}</code>{command.aliases.length > 0 && <span className="all-aliases">{t("Also:")} {command.aliases.join(', ')}</span>}<pre>{command.example}</pre><button onClick={() => { trackControl(analyticsSection, 'command-insert'); onInsert(command.example) }} className="insert-button"><Plus size={13} />{t("Insert example")}</button></div>}
      </div>
    )
  }
  return (
    <aside className="panel guide-panel" aria-labelledby="guide-title">
      <header className="panel-header"><div className="panel-heading"><span className="panel-step">03</span><h2 id="guide-title">{t("Turtle talk")}</h2></div><BookOpen size={17} /></header>
      <div className="guide-intro"><p>{t("A few words. Endless possibilities.")}</p><label className="search-field"><Search size={16} /><input type="search" aria-label={t("Search commands")} placeholder={t("Find a command…")} value={query} onChange={event => setQuery(event.target.value)} onBlur={() => { if (query.trim()) trackControl(analyticsSection, 'command-search') }} />{query && <button onClick={() => { trackControl(analyticsSection, 'command-search-clear'); setQuery('') }} aria-label={t("Clear command search")}><X size={14} /></button>}</label>
        <div className="guide-filter"><select aria-label={t("Command category")} value={category} onChange={event => { trackControl(analyticsSection, 'command-filter'); setCategory(event.target.value as Category | 'All') }}><option value="All">{t("All commands")}</option>{categories.map(category => <option key={category} value={category}>{t(category)}</option>)}</select><span aria-live="polite">{t('{count} of {total}', { count: results.length, total: commands.length })}</span></div>
      </div>
      <div className="command-list">
        {groups.map(group => <section key={group} aria-label={t('{category} commands', { category: t(group) })}><h3><span className={`category-dot category-${group.toLowerCase()}`} />{t(group)}</h3>{results.filter(command => command.category === group).map(entry)}</section>)}
        {results.length === 0 && <div className="empty-search"><Search size={26} /><strong>{t("No turtle words found")}</strong><p>{t("Try “turn”, “color”, or “repeat”.")}</p><button className="text-button" onClick={() => { trackControl(analyticsSection, 'command-show-all'); setQuery(''); setCategory('All') }}>{t("Show all commands")}</button></div>}
      </div>
      <footer className="guide-footer"><span aria-hidden="true">↳</span>{t("Click a word to explore its recipe.")}</footer>
    </aside>
  )
}
