import { findBlock, findConnection, pairKey } from './catalog'
import { mergeConfig, serializeConfig } from './config'
import type { Arrangement, Catalog, Combination } from './types'

export type BuildIssueCode =
  | 'catalog-empty'
  | 'canvas-empty'
  | 'unknown-block'
  | 'unknown-connection'
  | 'no-matching-combination'
  | 'missing-connection'
  | 'config-conflict'

export interface BuildIssue {
  code: BuildIssueCode
  message: string
}

export type BuildResult =
  | { ok: true; combination: Combination; config: string }
  | { ok: false; issues: BuildIssue[] }

/**
 * Checks an arrangement against the hard-coded known-good combinations:
 * - its blocks must be exactly those of one combination,
 * - every connection that combination requires must be drawn,
 * - other connections are allowed only if the catalog describes them.
 * Nothing is exported unless all of that holds.
 */
export function build(arrangement: Arrangement, catalog: Catalog): BuildResult {
  if (catalog.combinations.length === 0) {
    return fail('catalog-empty', 'No known-good combinations exist yet. They come from the grounding phase.')
  }
  const placed = new Set(arrangement.blocks)
  if (placed.size === 0) return fail('canvas-empty', 'Add some blocks to the canvas first.')

  const issues: BuildIssue[] = []
  const label = (id: string) => findBlock(catalog, id)?.label ?? id
  for (const id of placed) {
    if (!findBlock(catalog, id)) issues.push({ code: 'unknown-block', message: `Unknown block "${id}".` })
  }
  for (const pair of arrangement.connections) {
    if (!findConnection(catalog, pair) || !pair.every((id) => placed.has(id))) {
      issues.push({
        code: 'unknown-connection',
        message: `${label(pair[0])} and ${label(pair[1])} don't connect in the current catalog.`,
      })
    }
  }

  const combination = catalog.combinations.find(
    ({ blocks }) => blocks.length === placed.size && blocks.every((id) => placed.has(id)),
  )
  if (!combination) {
    issues.push({
      code: 'no-matching-combination',
      message: 'This set of blocks is not a combination that has been verified to boot.',
    })
    return { ok: false, issues }
  }

  const drawn = new Set(arrangement.connections.map(pairKey))
  for (const pair of combination.requiredConnections) {
    if (!drawn.has(pairKey(pair))) {
      issues.push({ code: 'missing-connection', message: `Connect ${label(pair[0])} to ${label(pair[1])}.` })
    }
  }

  const blocks = catalog.blocks.filter((block) => placed.has(block.id))
  const { config, conflicts } = mergeConfig(catalog.base, blocks)
  for (const { option, blocks: [a, b] } of conflicts) {
    issues.push({ code: 'config-conflict', message: `${label(a)} and ${label(b)} disagree on ${option}.` })
  }

  if (issues.length > 0) return { ok: false, issues }
  return { ok: true, combination, config: serializeConfig(catalog.base, config) }
}

function fail(code: BuildIssueCode, message: string): BuildResult {
  return { ok: false, issues: [{ code, message }] }
}
