import type { BlockId, Catalog, ConfigFragment, Setting, SettingValues } from './types'

const own = (values: SettingValues, id: string) => (Object.hasOwn(values, id) ? values[id] : undefined)

export function settingValue(setting: Setting, values: SettingValues): string {
  return own(values, setting.id) ?? setting.default
}

/** Why a value can't be used, or null if it can. */
export function settingProblem(setting: Setting, value: string): string | null {
  if (setting.kind === 'text') return setting.pattern.test(value) ? null : setting.rule
  const size = /^[1-9]\d{0,6}$/.test(value) ? Number(value) : NaN
  return size >= setting.min && size <= setting.max
    ? null
    : `Use a whole number of MiB from ${setting.min} to ${setting.max}.`
}

/** Settings that apply to what is on the canvas: the base's always, a block's while it is placed. */
export function activeSettings(catalog: Catalog, placed: readonly BlockId[]): Setting[] {
  return catalog.settings.filter(({ owner }) => owner.kind === 'part' || placed.includes(owner.id))
}

export function settingsOf(catalog: Catalog, owner: Setting['owner']): Setting[] {
  return catalog.settings.filter((setting) => setting.owner.kind === owner.kind && setting.owner.id === owner.id)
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
