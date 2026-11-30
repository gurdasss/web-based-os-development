import { findBlock, findConnection, pairKey } from './catalog'
import { mergeConfig, serializeConfig } from './config'
import { activeSettings, describeSetting, isCustom, settingOptions, settingProblem, settingValue } from './settings'
import type { Arrangement, Catalog, Combination, SettingValues } from './types'

export type BuildIssueCode =
  | 'catalog-empty'
  | 'canvas-empty'
  | 'unknown-block'
  | 'unknown-connection'
  | 'no-matching-combination'
  | 'missing-connection'
  | 'config-conflict'
  | 'invalid-setting'

export interface BuildIssue {
  code: BuildIssueCode
  message: string
}

export type BuildResult =
  /** `custom` describes settings that differ from what was booted. */
  | { ok: true; combination: Combination; config: string; custom: string[] }
  | { ok: false; issues: BuildIssue[] }

/**
 * Checks an arrangement against the hard-coded known-good combinations:
 * - its blocks must be exactly those of one combination,
 * - every connection that combination requires must be drawn,
 * - other connections are allowed only if the catalog describes them.
 * Settings may differ from what was booted, within their limits; the result says which.
 * Nothing is exported unless all of that holds.
 */
export function build(arrangement: Arrangement, catalog: Catalog, values: SettingValues = {}): BuildResult {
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

  // Also a safety check: Buildroot runs some of these values through a shell.
  const settings = activeSettings(catalog, arrangement.blocks)
  for (const setting of settings) {
    const problem = settingProblem(setting, settingValue(setting, values))
    if (problem) issues.push({ code: 'invalid-setting', message: `${setting.label}: ${problem}` })
  }

  if (issues.length > 0) return { ok: false, issues }
  return {
    ok: true,
    combination,
    config: serializeConfig(catalog.base, { ...config, ...settingOptions(settings, values) }),
    custom: settings
      .filter((setting) => isCustom(setting, values))
      .map((setting) => `${setting.label}: ${describeSetting(setting, values)}`),
  }
}

function fail(code: BuildIssueCode, message: string): BuildResult {
  return { ok: false, issues: [{ code, message }] }
}
