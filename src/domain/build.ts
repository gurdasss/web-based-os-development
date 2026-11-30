import { activeLinks, allParts, configSources, currentChoice, findBlock, findChoice, findPart } from './catalog'
import { mergeConfig, serializeConfig } from './config'
import { activeSettings, describeSetting, isCustom, settingOptions, settingProblem, settingValue } from './settings'
import type { Catalog, Combination, Design } from './types'

export type BuildIssueCode =
  | 'catalog-empty' | 'unknown-block' | 'unknown-choice' | 'link-not-met' | 'not-tested' | 'config-conflict' | 'invalid-setting'

export interface BuildIssue {
  code: BuildIssueCode
  /** A few words, for the status line. */
  summary: string
  message: string
}

export type BuildResult =
  /** `custom` describes settings that differ from what was booted. */
  | { ok: true; combination: Combination; config: string; custom: string[] }
  | { ok: false; issues: BuildIssue[] }

/**
 * Checks a design against the tested combinations: its choices and blocks must
 * be exactly those of one, and every link must be met. Settings may differ from
 * what was booted, within their limits; the result says which. Nothing is
 * exported unless all of that holds.
 */
export function build(design: Design, catalog: Catalog): BuildResult {
  if (catalog.combinations.length === 0) {
    return { ok: false, issues: [{ code: 'catalog-empty', summary: 'Nothing tested yet', message: 'No tested systems exist yet. They come from the grounding phase.' }] }
  }
  const issues: BuildIssue[] = []
  const placed = new Set(design.blocks)
  for (const id of placed) {
    if (!findBlock(catalog, id)) issues.push({ code: 'unknown-block', summary: 'Unknown component', message: `Unknown component "${id}".` })
  }
  for (const [id, choice] of Object.entries(design.choices)) {
    if (!findChoice(findPart(catalog, id), choice)) {
      issues.push({ code: 'unknown-choice', summary: 'Unknown choice', message: `Unknown choice "${choice}" for "${id}".` })
    }
  }
  for (const { link, met } of activeLinks(catalog, design)) {
    if (met) continue
    const part = findPart(catalog, link.part)
    const choice = findChoice(part, link.choice)?.label ?? link.choice
    issues.push({
      code: 'link-not-met',
      summary: `Needs ${choice}`,
      message: `${findBlock(catalog, link.block)?.label ?? link.block} needs ${part?.label ?? link.part} set to ${choice}.`,
    })
  }

  // Also a safety check: Buildroot runs some of these values through a shell.
  const settings = activeSettings(catalog, design)
  for (const setting of settings) {
    const problem = settingProblem(setting, settingValue(setting, design.settings))
    if (problem) issues.push({ code: 'invalid-setting', summary: `Check ${setting.label}`, message: `${setting.label}: ${problem}` })
  }

  const { config, conflicts } = mergeConfig(catalog.base, configSources(catalog, design))
  for (const { option, labels: [a, b] } of conflicts) {
    issues.push({ code: 'config-conflict', summary: 'Conflict', message: `${a} and ${b} disagree on ${option}.` })
  }

  const combination = catalog.combinations.find(
    ({ blocks, choices }) =>
      blocks.length === placed.size && blocks.every((id) => placed.has(id)) &&
      allParts(catalog).every((part) => currentChoice(part, design.choices)?.id === choices[part.id]),
  )
  // Any other problem already says what to fix.
  if (!combination && issues.length === 0) {
    issues.push({ code: 'not-tested', summary: 'Not tested', message: 'Nobody has built and booted this combination yet.' })
  }
  if (!combination || issues.length > 0) return { ok: false, issues }
  return {
    ok: true,
    combination,
    config: serializeConfig(catalog.base, { ...config, ...settingOptions(settings, design.settings) }),
    custom: settings
      .filter((setting) => isCustom(setting, design.settings))
      .map((setting) => `${setting.label}: ${describeSetting(setting, design.settings)}`),
  }
}

/** The result in a few words. */
export function buildStatus(result: BuildResult): string {
  if (!result.ok) return result.issues[0]?.summary ?? 'Not tested'
  return result.custom.length > 0 ? 'Tested, custom settings' : 'Tested'
}
