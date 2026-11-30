import { ViewportPortal } from '@xyflow/react'
import { partChange } from '../domain/catalog'
import type { BlockId, Catalog } from '../domain/types'
import { HEADER, ROW, type Rect } from './baseLayout'
import styles from './BaseSystem.module.css'
import type { Focus } from './DetailsPanel'

interface Props {
  catalog: Catalog
  placed: readonly BlockId[]
  region: Rect
  foundationTop: number
  onFocus: (focus: Focus) => void
}

/** What every system already has, drawn behind the blocks. */
export function BaseSystem({ catalog, placed, region, foundationTop, onFocus }: Props) {
  return (
    <ViewportPortal>
      <section
        className={styles.region}
        aria-label="Base system"
        style={{ left: region.x, top: region.y, width: region.width, height: region.height }}
      >
        <header className={styles.header} style={{ height: HEADER }}>
          <h2>Base system</h2>
          <p>Always included. Components you add go on top of it.</p>
        </header>
        <div className={styles.foundation} style={{ top: foundationTop }}>
          {catalog.base.layers.map((layer) => (
            <div key={layer.label} className={styles.layer} style={{ height: ROW }}>
              <span className={styles.layerLabel}>{layer.label}</span>
              {layer.parts.map((part) => {
                const change = partChange(catalog, part.id, placed)
                const focus = () => onFocus({ kind: 'part', id: part.id })
                return (
                  <button
                    key={part.id}
                    type="button"
                    data-base-part
                    className={`${styles.part} nodrag`}
                    data-changed={change ? '' : undefined}
                    onMouseEnter={focus}
                    onFocus={focus}
                    onClick={focus}
                  >
                    <span className={styles.partLabel}>
                      {part.label}
                      {change && <span className={styles.was}> was {part.value}</span>}
                    </span>
                    <span className={styles.value}>{change?.value ?? part.value}</span>
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </section>
    </ViewportPortal>
  )
}
