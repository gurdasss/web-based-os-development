import { ViewportPortal } from '@xyflow/react'
import { partChange } from '../domain/catalog'
import { describeSetting, isCustom, settingsOf } from '../domain/settings'
import type { BlockId, Catalog, SettingValues } from '../domain/types'
import { HEADER, ROW, type Rect } from './baseLayout'
import styles from './BaseSystem.module.css'

interface Props {
  catalog: Catalog
  placed: readonly BlockId[]
  region: Rect
  foundationTop: number
  values: SettingValues
  selected: string | null
  onHover: (part: string | null) => void
  onSelect: (part: string) => void
}

/** What every system already has, drawn behind the blocks. */
export function BaseSystem({ catalog, placed, region, foundationTop, values, selected, onHover, onSelect }: Props) {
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
                const settings = settingsOf(catalog, { kind: 'part', id: part.id })
                const custom = settings.filter((setting) => isCustom(setting, values))
                // A part that just shows a setting, like the hostname, shows its current value.
                const shownSetting = custom.find((setting) => setting.default === part.value)
                const extra = custom.filter((setting) => setting !== shownSetting).map((setting) => describeSetting(setting, values))
                const changed = change !== null || custom.length > 0
                const value = shownSetting ? describeSetting(shownSetting, values) : (change?.value ?? part.value)
                return (
                  <button
                    key={part.id}
                    type="button"
                    data-base-part
                    className={`${styles.part} nodrag`}
                    data-changed={changed ? '' : undefined}
                    aria-pressed={part.id === selected}
                    onMouseEnter={() => onHover(part.id)}
                    onMouseLeave={() => onHover(null)}
                    onFocus={() => onHover(part.id)}
                    onBlur={() => onHover(null)}
                    onClick={() => onSelect(part.id)}
                  >
                    <span className={styles.partLabel}>
                      {part.label}
                      {(change || shownSetting) && <span className={styles.was}> was {part.value}</span>}
                    </span>
                    <span className={styles.value}>{[value, ...extra].join(', ')}</span>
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
