import { findBlock, findConnection, findPart, partChange } from '../domain/catalog'
import { formatOption } from '../domain/config'
import type { BlockId, BlockPair, Catalog } from '../domain/types'
import styles from './DetailsPanel.module.css'

export type Focus = { kind: 'block'; id: BlockId } | { kind: 'connection'; pair: BlockPair } | { kind: 'part'; id: string }

interface Props {
  catalog: Catalog
  placed: readonly BlockId[]
  focus: Focus | null
}

export function DetailsPanel({ catalog, placed, focus }: Props) {
  if (focus?.kind === 'block') {
    const block = findBlock(catalog, focus.id)
    if (block) {
      return (
        <section className={styles.details}>
          <h2>{block.label}</h2>
          <p>{block.what}</p>
          <h3>Why it might be needed</h3>
          <p>{block.why}</p>
          <h3>Buildroot options</h3>
          <pre>{Object.entries(block.config).map(([option, value]) => formatOption(option, value)).join('\n')}</pre>
        </section>
      )
    }
  }
  if (focus?.kind === 'part') {
    const part = findPart(catalog, focus.id)
    if (part) {
      const change = partChange(catalog, part.id, placed)
      const changed = change ? change.block.config : {}
      const options = Object.entries({ ...part.options, ...changed })
      return (
        <section className={styles.details}>
          <h2>{part.label}: {change?.value ?? part.value}</h2>
          <p>{part.what}</p>
          {change && (
            <>
              <h3>Changed by {change.block.label}</h3>
              <p>Without it: {part.value}. {change.block.what}</p>
            </>
          )}
          {options.length > 0 && (
            <>
              <h3>Buildroot options</h3>
              <pre>{options.map(([option, value]) => formatOption(option, value)).join('\n')}</pre>
            </>
          )}
          {Object.keys(part.options).some((option) => !(option in catalog.base.config)) && (
            <p className={styles.note}>Options that are Buildroot defaults are not written to the exported config.</p>
          )}
        </section>
      )
    }
  }
  if (focus?.kind === 'connection') {
    const connection = findConnection(catalog, focus.pair)
    if (connection) {
      return (
        <section className={styles.details}>
          <h2>{connection.title}</h2>
          <p>{connection.explanation}</p>
        </section>
      )
    }
  }
  return (
    <section className={styles.details}>
      <h2>Details</h2>
      <p>Hover over a block, a connection or a part of the base system to see what it does.</p>
    </section>
  )
}
