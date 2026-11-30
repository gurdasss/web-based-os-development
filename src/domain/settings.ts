import type { Catalog, ConfigFragment, Design, Setting, SettingValues } from './types'
import { currentChoice, findPart } from './catalog'

export function settingValue(setting: Setting, values: SettingValues): string {
  return (Object.hasOwn(values, setting.id) ? values[setting.id] : undefined) ?? setting.default
}

/** Why a value can't be used, or null if it can. */
export function settingProblem(setting: Setting, value: string): string | null {
  if (setting.kind === 'text') return setting.pattern.test(value) ? null : setting.rule
  const size = /^[1-9]\d{0,6}$/.test(value) ? Number(value) : NaN
  return size >= setting.min && size <= setting.max
    ? null
    : `Use a whole number of MiB from ${setting.min} to ${setting.max}.`
}

/** Settings in effect: those of placed blocks, of parts, and of the choices made. */
export function activeSettings(catalog: Catalog, { choices, blocks }: Pick<Design, 'choices' | 'blocks'>): Setting[] {
  return catalog.settings.filter(({ owner }) => {
    if (owner.kind === 'block') return blocks.includes(owner.id)
    const part = findPart(catalog, owner.id)
    return part !== undefined && (owner.choice === undefined || currentChoice(part, choices)?.id === owner.choice)
  })
}

export function isCustom(setting: Setting, values: SettingValues): boolean {
  return settingValue(setting, values) !== setting.default
}

/** The options changed settings stand for. Callers must reject values with a settingProblem first. */
export function settingOptions(settings: readonly Setting[], values: SettingValues): ConfigFragment {
  return Object.fromEntries(
    settings
      .filter((setting) => isCustom(setting, values))
      .map((setting) => {
        const value = settingValue(setting, values)
        return [setting.option, setting.kind === 'mebibytes' ? `${value}M` : value]
      }),
  )
}

export function describeSetting(setting: Setting, values: SettingValues): string {
  const value = settingValue(setting, values)
  return setting.kind === 'mebibytes' ? `${value} MiB` : value
}
