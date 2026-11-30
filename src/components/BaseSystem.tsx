import { ViewportPortal } from '@xyflow/react'
import { currentChoice, findChoice, findPart } from '../domain/catalog'
import { activeSettings, describeSetting, isCustom } from '../domain/settings'
import type { Catalog, Design, Link, Part } from '../domain/types'
import { HEADER, LABEL_WIDTH, type Rect } from './baseLayout'
import styles from './BaseSystem.module.css'
import { sameFocus, type Focus } from './focus'

interface Props {
  catalog: Catalog
  design: Design
  region: Rect
  foundation: number
  parts: readonly (readonly Rect[])[]
  /** Links to draw, from a block's rectangle to a part's. */
  links: readonly { link: Link; met: boolean; from: Rect; to: Rect }[]
  selection: Focus | null
  onHover: (focus: Focus | null) => void
  onSelect: (focus: Focus) => void
}

/** What every system has, and how blocks rely on it, drawn behind the blocks. */
export function BaseSystem({ catalog, design, region, foundation, parts, links, selection, onHover, onSelect }: Props) {
  const interaction = (focus: Focus) => ({
    type: 'button' as const,
    'data-canvas-item': '',
    'aria-pressed': sameFocus(focus, selection),
    onMouseEnter: () => onHover(focus),
    onMouseLeave: () => onHover(null),
    onFocus: () => onHover(focus),
    onBlur: () => onHover(null),
    onClick: () => onSelect(focus),
  })

  return (
    <ViewportPortal>
      <section className={styles.base} aria-label="Base system">
        <div className={styles.region} style={box(region)}>
          <header className={styles.header} style={{ height: HEADER }}>
            <h2>Base system</h2>
            <p>In every system. Choose how its parts are; add components on top.</p>
          </header>
          <div className={styles.foundation} style={{ top: foundation - region.y }} />
        </div>

        {catalog.base.layers.map((layer, row) => {
          const first = parts[row]?.[0]
          return (
            <div key={layer.label}>
              {first && (
                <span className={styles.layer} style={box({ ...first, x: region.x, width: LABEL_WIDTH })}>{layer.label}</span>
              )}
              {layer.parts.map((part, index) => {
                const rect = parts[row]?.[index]
                if (!rect) return null
                const { value, was } = describePart(catalog, part, design)
                return (
                  <button key={part.id} className={styles.part} style={box(rect)} data-changed={was ? '' : undefined} {...interaction({ kind: 'part', id: part.id })}>
                    <span className={styles.partLabel}>{part.label}{was && <span className={styles.was}> was {was}</span>}</span>
                    <span className={styles.value}>{value}</span>
                  </button>
                )
              })}
            </div>
          )
        })}

        <svg className={styles.wires} aria-hidden="true">
          {links.map(({ link, met, from, to }) => {
            const [a, b] = ends(from, to)
            const bend = Math.max(30, (b.y - a.y) / 2)
            return (
              <path
                key={link.id}
                d={`M${a.x},${a.y} C${a.x},${a.y + bend} ${b.x},${b.y - bend} ${b.x},${b.y}`}
                data-unmet={met ? undefined : ''}
                data-selected={sameFocus({ kind: 'link', id: link.id }, selection) || undefined}
              />
            )
          })}
        </svg>
        {links.map(({ link, met, from, to }) => {
          const [a, b] = ends(from, to)
          return (
            <button
              key={link.id}
              className={styles.link}
              style={{ left: (a.x + b.x) / 2, top: (a.y + b.y) / 2 }}
              data-unmet={met ? undefined : ''}
              {...interaction({ kind: 'link', id: link.id })}
            >
              {met ? link.title : `Needs ${findChoice(findPart(catalog, link.part), link.choice)?.label ?? link.choice}`}
            </button>
          )
        })}
      </section>
    </ViewportPortal>
  )
}

/** What a part is now, and what it would be in a new project if that differs. */
function describePart(catalog: Catalog, part: Part, design: Design): { value: string; was: string | null } {
  const custom = activeSettings(catalog, design).filter(
    (setting) => setting.owner.kind === 'part' && setting.owner.id === part.id && isCustom(setting, design.settings),
  )
  const choice = currentChoice(part, design.choices)
  const normal = part.choices?.[0]?.label ?? part.value ?? ''
  // A part that just shows a setting, like the hostname, shows its current value.
  const shown = custom.find((setting) => setting.default === part.value)
  const own = shown ? describeSetting(shown, design.settings) : (choice?.label ?? part.value ?? '')
  const extra = custom.filter((setting) => setting !== shown).map((setting) => describeSetting(setting, design.settings))
  return { value: [own, ...extra].join(', '), was: own !== normal || extra.length > 0 ? normal : null }
}

function box({ x, y, width, height }: Rect) {
  return { left: x, top: y, width, height }
}

/** From the bottom of a block to the top of a part. */
function ends(from: Rect, to: Rect) {
  return [{ x: from.x + from.width / 2, y: from.y + from.height }, { x: to.x + to.width / 2, y: to.y }] as const
}
