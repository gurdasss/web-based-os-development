import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import type { BlockId } from '../domain/types'
import { itemAt, slotAngle, slotOffset, type PieItem } from '../pie/layout'
import { CategoryIcon } from './Icon'
import styles from './PieMenu.module.css'

const MAX_RADIUS_X = 168
const RADIUS_Y = 104
/** Half an item, plus a little air. Matches the max-width values in the stylesheet. */
const HALF_ITEM = 100
const HALF_ITEM_NARROW = 62
const NARROW = 560
const MARGIN_Y = RADIUS_Y + 34
/** Clicks further out than this cancel. A held flick counts at any distance. */
const REACH = 290
/** Less movement than this while holding counts as a plain right-click. */
export const FLICK = 14

const ARROWS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowUp: [0, -100], ArrowRight: [100, 0], ArrowDown: [0, 100], ArrowLeft: [-100, 0],
}

interface Point {
  x: number
  y: number
}

interface Props {
  items: readonly PieItem[]
  placed: readonly BlockId[]
  bounds: DOMRect
  at: Point
  onPick: (id: BlockId) => void
  onClose: () => void
  onHighlight: (id: BlockId) => void
}

export function PieMenu({ items, placed, bounds, at, onPick, onClose, onHighlight }: Props) {
  const menu = useRef<HTMLDivElement>(null)
  // Opened by a still-pressed right button: releasing it over a direction picks it.
  const holding = useRef(true)
  // Groups that have been entered, outermost first, each with where it opened.
  const [levels, setLevels] = useState<{ items: readonly PieItem[]; centre: Point }[]>([
    { items, centre: keepInside(at, bounds) },
  ])
  const level = levels.at(-1)!
  const [active, setActive] = useState<PieItem | null>(null)

  const isPlaced = (item: PieItem) => item.kind === 'block' && placed.includes(item.block)

  const highlight = (item: PieItem | null) => {
    if (item === active) return
    setActive(item)
    if (item?.kind === 'block') onHighlight(item.block)
  }

  const choose = (item: PieItem, pointer: Point) => {
    if (item.kind === 'group') {
      setLevels([...levels, { items: item.items, centre: keepInside(pointer, bounds) }])
      setActive(null)
    } else if (!isPlaced(item)) {
      onPick(item.block)
    }
  }

  const pointed = (event: { clientX: number; clientY: number }) =>
    itemAt(level.items, event.clientX - level.centre.x, event.clientY - level.centre.y)

  useLayoutEffect(() => {
    const previous = document.activeElement
    menu.current?.focus({ preventScroll: true })
    return () => {
      if (previous instanceof HTMLElement && previous !== document.body) previous.focus({ preventScroll: true })
    }
  }, [])

  // On the window: the flick may end outside the canvas.
  useEffect(() => {
    const onPointerUp = (event: PointerEvent) => {
      if (event.button !== 2 || !holding.current) return
      holding.current = false
      if (Math.hypot(event.clientX - at.x, event.clientY - at.y) < FLICK) return
      const item = pointed(event)
      if (item) choose(item, { x: event.clientX, y: event.clientY })
    }
    const onContextMenu = (event: Event) => event.preventDefault()
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('contextmenu', onContextMenu)
    window.addEventListener('blur', onClose)
    return () => {
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('contextmenu', onContextMenu)
      window.removeEventListener('blur', onClose)
    }
  })

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const arrow = ARROWS[event.key]
    if (event.key === 'Escape') onClose()
    else if (event.key === 'Backspace') {
      if (levels.length > 1) {
        setLevels(levels.slice(0, -1))
        setActive(null)
      } else onClose()
    } else if (/^[1-8]$/.test(event.key)) {
      const item = level.items.find(({ slot }) => slot === Number(event.key) - 1)
      if (item) {
        highlight(item)
        choose(item, level.centre)
      }
    } else if (arrow) {
      const item = itemAt(level.items, arrow[0], arrow[1])
      if (item) highlight(item)
    } else if (event.key === 'Enter' || event.key === ' ') {
      if (active && !event.repeat) choose(active, level.centre)
    } else if (event.key === 'Tab') {
      const order = [...level.items].sort((a, b) => a.slot - b.slot)
      const step = event.shiftKey ? -1 : 1
      const index = active ? order.indexOf(active) + step : event.shiftKey ? -1 : 0
      highlight(order[(index + order.length) % order.length] ?? null)
    } else return
    event.preventDefault()
    event.stopPropagation()
  }

  const centre = { left: level.centre.x - bounds.left, top: level.centre.y - bounds.top }
  const itemId = (item: PieItem) => `pie-${levels.length}-${item.slot}`

  return (
    <div
      ref={menu}
      className={bounds.width <= NARROW ? `${styles.overlay} ${styles.narrow}` : styles.overlay}
      role="menu"
      aria-label="Add a component"
      aria-activedescendant={active ? itemId(active) : undefined}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      onPointerMove={(event) => {
        if (event.pointerType === 'mouse') highlight(pointed(event))
      }}
      onClick={(event) => {
        const distance = Math.hypot(event.clientX - level.centre.x, event.clientY - level.centre.y)
        const item = distance <= REACH ? pointed(event) : null
        if (!item) onClose()
        else {
          highlight(item)
          choose(item, { x: event.clientX, y: event.clientY })
        }
      }}
    >
      <div key={levels.length} className={styles.pie} style={centre}>
        <svg className={styles.ring} viewBox="-60 -60 120 120" aria-hidden="true">
          <circle r="22" />
          {active && <line x1="0" y1="-26" x2="0" y2="-46" transform={`rotate(${(slotAngle(active.slot) * 180) / Math.PI})`} />}
        </svg>
        {level.items.map((item) => {
          const offset = slotOffset(item.slot, radiusX(bounds), RADIUS_Y)
          return (
            <div
              key={item.slot}
              id={itemId(item)}
              role="menuitem"
              aria-disabled={isPlaced(item)}
              aria-haspopup={item.kind === 'group' ? 'menu' : undefined}
              aria-label={item.label}
              className={styles.item}
              data-active={item === active || undefined}
              style={{ '--x': `${offset.x}px`, '--y': `${offset.y}px` } as CSSProperties}
            >
              <CategoryIcon category={item.category} />
              <span className={styles.text}>
                <span className={styles.label}>{item.label}{item.kind === 'group' && ' …'}</span>
                <small>{isPlaced(item) ? 'On the canvas' : item.kind === 'block' ? item.category : item.hint}</small>
              </span>
              <kbd>{item.slot + 1}</kbd>
            </div>
          )
        })}
      </div>
      <p className={styles.hint}>
        {active ? active.hint : <>Point and click, or press a number. <kbd>Esc</kbd> cancels.</>}
      </p>
    </div>
  )
}

const halfItem = (bounds: DOMRect) => (bounds.width <= NARROW ? HALF_ITEM_NARROW : HALF_ITEM)
const radiusX = (bounds: DOMRect) => Math.min(MAX_RADIUS_X, bounds.width / 2 - halfItem(bounds))

/** Moves the centre so the whole pie shows, or centres it where the canvas is too small. */
function keepInside({ x, y }: Point, bounds: DOMRect): Point {
  const clamp = (value: number, start: number, size: number, margin: number) =>
    size < margin * 2 ? start + size / 2 : Math.min(Math.max(value, start + margin), start + size - margin)
  return { x: clamp(x, bounds.left, bounds.width, radiusX(bounds) + halfItem(bounds)), y: clamp(y, bounds.top, bounds.height, MARGIN_Y) }
}
