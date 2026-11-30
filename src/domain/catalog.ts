import { mergeConfig, type ConfigSource } from './config'
import { settingProblem } from './settings'
import type { Block, BlockId, Catalog, Choice, ChoiceId, Design, Link, Part, PartId } from './types'

export function findBlock(catalog: Catalog, id: BlockId): Block | undefined {
  return catalog.blocks.find((block) => block.id === id)
}

export function allParts(catalog: Catalog): Part[] {
  return catalog.base.layers.flatMap((layer) => layer.parts)
}

export function findPart(catalog: Catalog, id: PartId): Part | undefined {
  return allParts(catalog).find((part) => part.id === id)
}

export function findChoice(part: Part | undefined, id: ChoiceId | undefined): Choice | undefined {
  return part?.choices?.find((choice) => choice.id === id)
}

/** The choice in effect; undefined for parts without choices, or for a choice that doesn't exist. */
export function currentChoice(part: Part, choices: Design['choices']): Choice | undefined {
  return Object.hasOwn(choices, part.id) ? findChoice(part, choices[part.id]) : part.choices?.[0]
}

/** What new projects start with. */
export function defaultChoices(catalog: Catalog): Record<PartId, ChoiceId> {
  return Object.fromEntries(
    allParts(catalog).flatMap((part) => (part.choices?.[0] ? [[part.id, part.choices[0].id]] : [])),
  )
}

/** Everything in a design that contributes options, in catalog order. */
export function configSources(catalog: Catalog, { choices, blocks }: Pick<Design, 'choices' | 'blocks'>): ConfigSource[] {
  return [
    ...allParts(catalog).flatMap((part) => {
      const choice = currentChoice(part, choices)
      return choice ? [{ label: `${part.label} (${choice.label})`, config: choice.config }] : []
    }),
    ...catalog.blocks.filter((block) => blocks.includes(block.id)),
  ]
}

/** The links of placed blocks, and whether the part they rely on is set as needed. */
export function activeLinks(catalog: Catalog, { choices, blocks }: Pick<Design, 'choices' | 'blocks'>): { link: Link; met: boolean }[] {
  return catalog.links
    .filter((link) => blocks.includes(link.block))
    .map((link) => {
      const part = findPart(catalog, link.part)
      return { link, met: part !== undefined && currentChoice(part, choices)?.id === link.choice }
    })
}

/** Authoring errors in a catalog. Run against the shipped catalog by the test suite. */
export function checkCatalog(catalog: Catalog): string[] {
  const problems: string[] = []
  const unique = (what: string, ids: readonly string[]) => {
    for (const id of new Set(ids.filter((id, index) => ids.indexOf(id) !== index))) problems.push(`Duplicate ${what} "${id}"`)
  }
  const validOptions = (where: string, options: object) => {
    for (const option of Object.keys(options)) {
      if (!/^BR2_[A-Za-z0-9_]+$/.test(option)) problems.push(`${where}: invalid option "${option}"`)
    }
  }
  const parts = allParts(catalog)
  unique('part', parts.map(({ id }) => id))
  unique('block', catalog.blocks.map(({ id }) => id))
  unique('setting', catalog.settings.map(({ id }) => id))
  unique('setting option', catalog.settings.map(({ option }) => option))
  unique('link', catalog.links.map(({ id }) => id))
  unique('combination', catalog.combinations.map(({ id }) => id))

  for (const part of parts) {
    const where = `Part "${part.id}"`
    validOptions(where, part.options)
    if ((part.value === undefined) === (part.choices === undefined)) problems.push(`${where} needs either a value or choices`)
    if (part.choices && part.choices.length < 2) problems.push(`${where} needs at least two choices`)
    unique(`choice of part "${part.id}"`, (part.choices ?? []).map(({ id }) => id))
    for (const choice of part.choices ?? []) validOptions(where, choice.config)
    for (const [option, value] of Object.entries(part.options)) {
      const set = catalog.base.config[option]
      if (set !== undefined && set !== value) problems.push(`${where}: ${option} differs from the base`)
    }
  }
  for (const block of catalog.blocks) validOptions(`Block "${block.id}"`, block.config)

  for (const setting of catalog.settings) {
    const where = `Setting "${setting.id}"`
    if (settingProblem(setting, setting.default)) problems.push(`${where}: its default breaks its own rule`)
    const { owner } = setting
    const part = owner.kind === 'part' ? findPart(catalog, owner.id) : undefined
    const choice = owner.kind === 'part' ? findChoice(part, owner.choice) : undefined
    const block = owner.kind === 'block' ? findBlock(catalog, owner.id) : undefined
    if ((!part && !block) || (owner.kind === 'part' && owner.choice !== undefined && !choice)) {
      problems.push(`${where}: its owner does not exist`)
      continue
    }
    const shown = { ...part?.options, ...choice?.config, ...block?.config }
    if (shown[setting.option] !== (setting.kind === 'mebibytes' ? `${setting.default}M` : setting.default)) {
      problems.push(`${where}: its owner does not have ${setting.option} at the default`)
    }
    for (const other of catalog.blocks) {
      if (other !== block && setting.option in other.config) problems.push(`${where}: block "${other.id}" also sets ${setting.option}`)
    }
  }

  for (const link of catalog.links) {
    if (!findBlock(catalog, link.block) || !findChoice(findPart(catalog, link.part), link.choice)) {
      problems.push(`Link "${link.id}": its block, part or choice does not exist`)
    }
  }

  const seen = new Set<string>()
  for (const combination of catalog.combinations) {
    const where = `Combination "${combination.id}"`
    if (combination.evidence.trim() === '') problems.push(`${where} has no grounding evidence`)
    if (new Set(combination.blocks).size !== combination.blocks.length) problems.push(`${where} repeats a block`)
    for (const id of combination.blocks) if (!findBlock(catalog, id)) problems.push(`${where}: unknown block "${id}"`)
    for (const part of parts) {
      if (part.choices && !findChoice(part, combination.choices[part.id])) problems.push(`${where}: no choice for part "${part.id}"`)
    }
    for (const id of Object.keys(combination.choices)) {
      if (!findPart(catalog, id)?.choices) problems.push(`${where}: part "${id}" has no choices`)
    }
    const key = JSON.stringify([parts.map(({ id }) => combination.choices[id] ?? null), [...combination.blocks].sort()])
    if (seen.has(key)) problems.push(`${where} is the same system as another combination`)
    seen.add(key)
    for (const { link, met } of activeLinks(catalog, combination)) {
      if (!met) problems.push(`${where}: link "${link.id}" is not met`)
    }
    for (const { option, labels } of mergeConfig(catalog.base, configSources(catalog, combination)).conflicts) {
      problems.push(`${where}: ${labels.join(' and ')} disagree on ${option}`)
    }
  }
  return problems
}
