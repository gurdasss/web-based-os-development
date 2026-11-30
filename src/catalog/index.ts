import type { Catalog } from '../domain/types'
import { base } from './base'

/**
 * Intentionally empty. Blocks, connections and combinations are added only from
 * results recorded in grounding/experiments/, never from guesses.
 */
export const catalog: Catalog = {
  base,
  blocks: [],
  connections: [],
  combinations: [],
}
