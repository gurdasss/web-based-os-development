/** true => `KEY=y`, false => `# KEY is not set`, string => quoted, number => bare. */
export type ConfigValue = boolean | string | number
export type ConfigFragment = Readonly<Record<string, ConfigValue>>

export type BlockId = string
export type PartId = string
export type ChoiceId = string

/** One way a part can be. */
export interface Choice {
  id: ChoiceId
  label: string
  what: string
  /** Options this choice adds to the base; empty if it is what Buildroot does anyway. */
  config: ConfigFragment
}

/** Something every system has. The user may choose which kind, but not add or remove it. */
export interface Part {
  id: PartId
  label: string
  what: string
  /** What it is, for parts without choices. */
  value?: string
  /** The ways it can be, the one new projects start with first. */
  choices?: readonly Choice[]
  /** Options behind it, for display. Those that are Buildroot defaults are not exported. */
  options: ConfigFragment
}

/** Something the base does not have, which the user can add. */
export interface Block {
  id: BlockId
  label: string
  category: string
  /** What it is. */
  what: string
  /** Why a system might need it. */
  why: string
  /** The bounded set of Buildroot options this block stands for. */
  config: ConfigFragment
}

/** A block that only does its job with a part set a certain way. Drawn and checked automatically. */
export interface Link {
  id: string
  block: BlockId
  part: PartId
  choice: ChoiceId
  title: string
  /** What the two provide together. */
  explanation: string
}

/** A system that was built and booted by hand. */
export interface Combination {
  id: string
  label: string
  /** For every part that has choices. */
  choices: Readonly<Record<PartId, ChoiceId>>
  blocks: readonly BlockId[]
  /** Path of the grounding experiment that proved it, e.g. `grounding/experiments/001-baseline.md`. */
  evidence: string
}

export interface BaseConfig {
  buildrootVersion: string
  defconfigName: string
  config: ConfigFragment
  /** The base system, top to bottom. */
  layers: readonly { label: string; parts: readonly Part[] }[]
}

/** What a setting or explanation belongs to. A setting may apply to one choice of a part only. */
export type SettingOwner = { kind: 'part'; id: PartId; choice?: ChoiceId } | { kind: 'block'; id: BlockId }

/** Something the user may change, within limits. Values are kept as typed, as strings. */
export type Setting = {
  id: string
  owner: SettingOwner
  label: string
  help: string
  option: string
  /** The value that was booted. */
  default: string
} & (
  | { kind: 'text'; pattern: RegExp; rule: string; maxLength: number }
  | { kind: 'mebibytes'; min: number; max: number }
)

/** Changed settings by id. */
export type SettingValues = Readonly<Record<string, string>>

export interface Catalog {
  base: BaseConfig
  settings: readonly Setting[]
  blocks: readonly Block[]
  links: readonly Link[]
  combinations: readonly Combination[]
}

/** The user's design. Parts missing from `choices` are at their first choice. */
export interface Design {
  choices: Readonly<Record<PartId, ChoiceId>>
  blocks: readonly BlockId[]
  settings: SettingValues
}
