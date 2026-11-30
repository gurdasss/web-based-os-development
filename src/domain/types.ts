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

export interface BaseConfig {
  buildrootVersion: string
  defconfigName: string
  config: ConfigFragment
}

export interface Catalog {
  base: BaseConfig
  blocks: readonly BlockDefinition[]
  connections: readonly ConnectionDefinition[]
  combinations: readonly Combination[]
}

/** What the user has put on the canvas. */
export interface Arrangement {
  blocks: readonly BlockId[]
  connections: readonly BlockPair[]
}
