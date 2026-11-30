import { findConnection, pairKey } from '../domain/catalog'
import type { Arrangement, BlockDefinition, BlockId, Catalog } from '../domain/types'

export interface SearchGroup {
  category: string
  blocks: BlockDefinition[]
}

/** Where a word was found, best first. */
function wordRank(block: BlockDefinition, word: string): number {
  const label = block.label.toLowerCase()
  if (label.startsWith(word)) return 0
  if (label.split(/[^a-z0-9]+/).some((part) => part.startsWith(word))) return 1
  if (label.includes(word)) return 2
  if (block.category.toLowerCase().includes(word)) return 3
  if (Object.keys(block.config).some((option) => option.toLowerCase().includes(word))) return 4
  if (`${block.what} ${block.why}`.toLowerCase().includes(word)) return 5
  return Infinity
}

/** Blocks matching every word, grouped by category, best category and block first. */
export function searchBlocks(blocks: readonly BlockDefinition[], query: string): SearchGroup[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const ranked = blocks
    .map((block) => ({ block, rank: words.reduce((sum, word) => sum + wordRank(block, word), 0) }))
    .filter(({ rank }) => rank < Infinity)
    .sort((a, b) => a.rank - b.rank) // stable, so ties keep catalog order
  const groups = new Map<string, SearchGroup>()
  for (const { block } of ranked) {
    const group = groups.get(block.category) ?? { category: block.category, blocks: [] }
    group.blocks.push(block)
    groups.set(block.category, group)
  }
  return [...groups.values()]
}

/** Blocks the catalog says can be connected to `from`. */
export function compatibleBlocks(catalog: Catalog, from: BlockId): BlockDefinition[] {
  return catalog.blocks.filter((block) => block.id !== from && findConnection(catalog, [from, block.id]))
}

export type Action = 'add' | 'add-connected' | 'connect' | 'none'

/** What choosing a block would do, given what is on the canvas and the wire being drawn, if any. */
export function actionFor(catalog: Catalog, { blocks, connections }: Arrangement, id: BlockId, from: BlockId | null): Action {
  const placed = blocks.includes(id)
  const connectable =
    from !== null && from !== id && findConnection(catalog, [from, id]) !== undefined &&
    !connections.some((pair) => pairKey(pair) === pairKey([from, id]))
  if (placed) return connectable ? 'connect' : 'none'
  return connectable ? 'add-connected' : 'add'
}
