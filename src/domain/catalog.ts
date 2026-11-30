import { mergeConfig } from './config'
import { settingProblem } from './settings'
import type { BasePart, BlockDefinition, BlockId, BlockPair, Catalog, ConnectionDefinition } from './types'

/** Order-independent identity of a connection. */
export function pairKey([a, b]: BlockPair): string {
  return JSON.stringify([a, b].sort())
}

export function findBlock(catalog: Catalog, id: BlockId): BlockDefinition | undefined {
  return catalog.blocks.find((block) => block.id === id)
}

export function findConnection(catalog: Catalog, pair: BlockPair): ConnectionDefinition | undefined {
  const key = pairKey(pair)
  return catalog.connections.find((connection) => pairKey(connection.between) === key)
}

export function findPart(catalog: Catalog, id: string): BasePart | undefined {
  return catalog.base.layers.flatMap((layer) => layer.parts).find((part) => part.id === id)
}

/** What a base part has become, if a placed block changes it. */
export function partChange(
  catalog: Catalog, part: string, placed: readonly BlockId[],
): { block: BlockDefinition; value: string } | null {
  for (const block of catalog.blocks) {
    const change = placed.includes(block.id) ? block.changes?.find((entry) => entry.part === part) : undefined
    if (change) return { block, value: change.value }
  }
  return null
}

/** Authoring errors in a catalog. Run against the shipped catalog by the test suite. */
export function checkCatalog(catalog: Catalog): string[] {
  const problems: string[] = []
  const ids = new Set<BlockId>()
  const parts = catalog.base.layers.flatMap((layer) => layer.parts)
  if (new Set(parts.map((part) => part.id)).size !== parts.length) problems.push('Duplicate base part id')
  for (const part of parts) {
    for (const [option, value] of Object.entries(part.options)) {
      const set = catalog.base.config[option]
      if (set !== undefined && set !== value) problems.push(`Base part "${part.id}": ${option} differs from the base`)
    }
  }
  for (const block of catalog.blocks) {
    if (ids.has(block.id)) problems.push(`Duplicate block id "${block.id}"`)
    ids.add(block.id)
    for (const { part } of block.changes ?? []) {
      if (!parts.some(({ id }) => id === part)) problems.push(`Block "${block.id}": unknown base part "${part}"`)
    }
    for (const key of Object.keys(block.config)) {
      if (!/^BR2_[A-Za-z0-9_]+$/.test(key)) problems.push(`Block "${block.id}": invalid option "${key}"`)
    }
  }

  const settingIds = new Set<string>()
  const settingOptions = new Set<string>()
  for (const setting of catalog.settings) {
    const where = `Setting "${setting.id}"`
    if (settingIds.has(setting.id)) problems.push(`Duplicate setting id "${setting.id}"`)
    if (settingOptions.has(setting.option)) problems.push(`${where}: ${setting.option} already has a setting`)
    settingIds.add(setting.id)
    settingOptions.add(setting.option)
    if (settingProblem(setting, setting.default)) problems.push(`${where}: its default breaks its own rule`)
    const { kind, id } = setting.owner
    const shown = kind === 'part' ? parts.find((part) => part.id === id)?.options : findBlock(catalog, id)?.config
    if (!shown) problems.push(`${where}: unknown ${kind} "${id}"`)
    else {
      const value = setting.kind === 'mebibytes' ? `${setting.default}M` : setting.default
      if (shown[setting.option] !== value) problems.push(`${where}: its ${kind} does not have ${setting.option} at the default`)
    }
    const others = catalog.blocks.filter((block) => !(kind === 'block' && block.id === id) && setting.option in block.config)
    for (const block of others) problems.push(`${where}: block "${block.id}" also sets ${setting.option}`)
  }

  const described = new Set<string>()
  for (const { between } of catalog.connections) {
    const key = pairKey(between)
    if (between[0] === between[1]) problems.push(`Connection ${key} links a block to itself`)
    if (described.has(key)) problems.push(`Duplicate connection ${key}`)
    described.add(key)
    for (const id of between) if (!ids.has(id)) problems.push(`Connection ${key}: unknown block "${id}"`)
  }

  const combinationIds = new Set<string>()
  const blockSets = new Set<string>()
  for (const combination of catalog.combinations) {
    const where = `Combination "${combination.id}"`
    if (combinationIds.has(combination.id)) problems.push(`Duplicate combination id "${combination.id}"`)
    combinationIds.add(combination.id)
    const members = new Set(combination.blocks)
    if (members.size === 0) problems.push(`${where} has no blocks`)
    if (members.size !== combination.blocks.length) problems.push(`${where} repeats a block`)
    const setKey = JSON.stringify([...members].sort())
    if (blockSets.has(setKey)) problems.push(`${where} has the same blocks as another combination`)
    blockSets.add(setKey)
    if (combination.evidence.trim() === '') problems.push(`${where} has no grounding evidence`)
    for (const id of members) if (!ids.has(id)) problems.push(`${where}: unknown block "${id}"`)
    for (const pair of combination.requiredConnections) {
      if (!described.has(pairKey(pair))) problems.push(`${where}: undescribed connection ${pairKey(pair)}`)
      if (!pair.every((id) => members.has(id))) {
        problems.push(`${where}: connection ${pairKey(pair)} leaves the combination`)
      }
    }
    const blocks = catalog.blocks.filter((block) => members.has(block.id))
    const changed = blocks.flatMap((block) => (block.changes ?? []).map(({ part }) => part))
    if (new Set(changed).size !== changed.length) problems.push(`${where}: two blocks change the same base part`)
    for (const { option, blocks: owners } of mergeConfig(catalog.base, blocks).conflicts) {
      problems.push(`${where}: ${owners.join(' and ')} disagree on ${option}`)
    }
  }
  return problems
}
