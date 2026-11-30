import { allParts, currentChoice } from '../domain/catalog'
import type { Catalog, ConfigFragment, Design } from '../domain/types'

/** What picking an entry does: add a block, set a part's choice, or just show something. */
export type SearchPick =
  | { kind: 'block'; id: string }
  | { kind: 'choice'; part: string; choice: string }
  | { kind: 'part'; id: string }

export interface Entry {
  key: string
  label: string
  category: string
  pick: SearchPick
  /** Already so: picking it changes nothing, and shows it instead. */
  current: boolean
  words: string
  options: ConfigFragment
}

export interface EntryGroup {
  category: string
  entries: Entry[]
}

const BASE = 'Base system'

/** Everything the search can find: blocks, the choices of parts, and parts without choices. */
export function searchEntries(catalog: Catalog, { choices, blocks }: Omit<Design, 'settings'>): Entry[] {
  return [
    ...catalog.blocks.map((block): Entry => ({
      key: `block ${block.id}`,
      label: block.label,
      category: block.category,
      pick: { kind: 'block', id: block.id },
      current: blocks.includes(block.id),
      words: `${block.what} ${block.why}`,
      options: block.config,
    })),
    ...allParts(catalog).flatMap((part): Entry[] =>
      part.choices
        ? part.choices.map((choice) => ({
            key: `choice ${part.id} ${choice.id}`,
            label: `${part.label}: ${choice.label}`,
            category: BASE,
            pick: { kind: 'choice', part: part.id, choice: choice.id },
            current: currentChoice(part, choices)?.id === choice.id,
            words: `${part.what} ${choice.what}`,
            options: { ...part.options, ...choice.config },
          }))
        : [{
            key: `part ${part.id}`,
            label: part.label,
            category: BASE,
            pick: { kind: 'part', id: part.id },
            current: true,
            words: `${part.value ?? ''} ${part.what}`,
            options: part.options,
          }],
    ),
  ]
}



/** Where a word was found, best first. */
function wordRank(entry: Entry, word: string): number {
  const label = entry.label.toLowerCase()
  if (label.startsWith(word)) return 0
  if (label.split(/[^a-z0-9]+/).some((part) => part.startsWith(word))) return 1
  if (label.includes(word)) return 2
  if (entry.category.toLowerCase().includes(word)) return 3
  if (Object.keys(entry.options).some((option) => option.toLowerCase().includes(word))) return 4
  if (entry.words.toLowerCase().includes(word)) return 5
  return Infinity
}

/** Entries matching every word, grouped by category, best category and entry first. */
export function search(entries: readonly Entry[], query: string): EntryGroup[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const ranked = entries
    .map((entry) => ({ entry, rank: words.reduce((sum, word) => sum + wordRank(entry, word), 0) }))
    .filter(({ rank }) => rank < Infinity)
    .sort((a, b) => a.rank - b.rank) // stable, so ties keep catalog order
  const groups = new Map<string, EntryGroup>()
  for (const { entry } of ranked) {
    const group = groups.get(entry.category) ?? { category: entry.category, entries: [] }
    group.entries.push(entry)
    groups.set(entry.category, group)
  }
  return [...groups.values()]
}
