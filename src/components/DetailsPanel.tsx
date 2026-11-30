import { findBlock, findConnection } from '../domain/catalog'
import { formatOption } from '../domain/config'
import type { BlockId, BlockPair, Catalog } from '../domain/types'
import styles from './DetailsPanel.module.css'

export type Focus = { kind: 'block'; id: BlockId } | { kind: 'connection'; pair: BlockPair }

export function DetailsPanel({ catalog, focus }: { catalog: Catalog; focus: Focus | null }) {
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
      <p>Hover over a block or connection to see what it does.</p>
    </section>
  )
}
