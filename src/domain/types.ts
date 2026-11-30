/** true => `KEY=y`, false => `# KEY is not set`, string => quoted, number => bare. */
export type ConfigValue = boolean | string | number
export type ConfigFragment = Readonly<Record<string, ConfigValue>>

export type BlockId = string
/** Connections are undirected: [a, b] means the same as [b, a]. */
export type BlockPair = readonly [BlockId, BlockId]

export interface BlockDefinition {
  id: BlockId
  label: string
  category: string
  /** What it is. */
  what: string
  /** Why a system might need it. */
  why: string
  /** The bounded set of Buildroot options this block stands for. */
  config: ConfigFragment
  /** Parts of the base system this block alters, and what they become. */
  changes?: readonly { part: string; value: string }[]
}

export interface ConnectionDefinition {
  between: BlockPair
  title: string
  /** What the combination of the two blocks provides. */
  explanation: string
}

/** A set of blocks that was built and booted by hand. */
export interface Combination {
  id: string
  label: string
  blocks: readonly BlockId[]
  requiredConnections: readonly BlockPair[]
  /** Path of the grounding experiment that proved it, e.g. `grounding/experiments/001-baseline.md`. */
  evidence: string
}

/** Something every system has before any block is added. For display only; never exported. */
export interface BasePart {
  id: string
  label: string
  value: string
  what: string
  /** The options behind it, including ones that are Buildroot defaults rather than set in the base. */
  options: ConfigFragment
}

export interface BaseConfig {
  buildrootVersion: string
  defconfigName: string
  config: ConfigFragment
  /** The base system's layers, top to bottom. */
  layers: readonly { label: string; parts: readonly BasePart[] }[]
}

/** Something the user may change, within limits. Values are kept as typed, as strings. */
export type Setting = {
  id: string
  /** The base part or block whose details show it. */
  owner: { kind: 'part' | 'block'; id: string }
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
  blocks: readonly BlockDefinition[]
  connections: readonly ConnectionDefinition[]
  combinations: readonly Combination[]
}

/** What the user has put on the canvas. */
export interface Arrangement {
  blocks: readonly BlockId[]
  connections: readonly BlockPair[]
}
