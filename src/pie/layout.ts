import type { BlockDefinition, BlockId } from '../domain/types'

/** Slots run clockwise from the top: 0 N, 1 NE, 2 E, 3 SE, 4 S, 5 SW, 6 W, 7 NW. Key = slot + 1. */
export const SLOTS = 8
export type Slot = number

// Directions are muscle memory: never move an existing category to another slot.
const CATEGORY_SLOTS: Readonly<Record<string, Slot>> = { Networking: 0, Services: 2, Filesystem: 6 }
const FILL_ORDER: readonly Slot[] = [0, 2, 6, 4, 1, 3, 7, 5]
const MORE_SLOT: Slot = 4

export type PieItem =
  | { kind: 'block'; slot: Slot; label: string; hint: string; category: string; block: BlockId }
  | { kind: 'group'; slot: Slot; label: string; hint: string; category: string; items: PieItem[] }

type Unplaced = PieItem extends infer T ? (T extends PieItem ? Omit<T, 'slot'> : never) : never

/**
 * Categories around the pie, blocks inside them. A category with a single block
 * is that block, so it takes one flick instead of two.
 */
export function pieItems(blocks: readonly BlockDefinition[]): PieItem[] {
  const categories = [...new Set(blocks.map((block) => block.category))]
  const entries = categories.map((category): Unplaced => {
    const members = blocks
      .filter((block) => block.category === category)
      .map((block): Unplaced => ({
        kind: 'block', label: block.label, hint: block.what, category, block: block.id,
      }))
    return members.length === 1
      ? members[0]!
      : { kind: 'group', label: category, hint: `${members.length} components`, category, items: place(members) }
  })
  return place(entries, (entry) => CATEGORY_SLOTS[entry.category])
}

const noPreference = (): Slot | undefined => undefined

function place(entries: readonly Unplaced[], preferred: (entry: Unplaced) => Slot | undefined = noPreference): PieItem[] {
  const overflow = entries.length > SLOTS
  const shown = overflow ? entries.slice(0, SLOTS - 1) : entries
  const taken = new Set<Slot>(overflow ? [MORE_SLOT] : [])
  const slots = new Map<Unplaced, Slot>()
  const claim = (entry: Unplaced, slot: Slot | undefined) => {
    if (slot === undefined || taken.has(slot)) return
    taken.add(slot)
    slots.set(entry, slot)
  }
  for (const entry of shown) claim(entry, preferred(entry))
  const reserved = new Set(Object.values(CATEGORY_SLOTS))
  for (const entry of shown) {
    if (slots.has(entry)) continue
    const free = FILL_ORDER.filter((slot) => !taken.has(slot))
    // Leave the known categories' slots alone while there is room elsewhere.
    claim(entry, preferred === noPreference ? free[0] : (free.find((slot) => !reserved.has(slot)) ?? free[0]))
  }
  const items = shown.map((entry) => ({ ...entry, slot: slots.get(entry)! }) as PieItem)
  if (overflow) {
    const rest = entries.slice(SLOTS - 1)
    items.push({
      kind: 'group', slot: MORE_SLOT, label: 'More', hint: `${rest.length} more`, category: '', items: place(rest, preferred),
    })
  }
  return items
}

const DEAD_ZONE = 28
const MAX_ANGLE = Math.PI / 3

/** The item a pointer offset from the centre points at: nearest occupied direction, if near enough. */
export function itemAt(items: readonly PieItem[], dx: number, dy: number): PieItem | null {
  if (Math.hypot(dx, dy) < DEAD_ZONE) return null
  const angle = Math.atan2(dx, -dy) // 0 is up, clockwise positive
  let best: PieItem | null = null
  let bestDistance = MAX_ANGLE
  for (const item of items) {
    const difference = Math.abs(angle - slotAngle(item.slot)) % (2 * Math.PI)
    const distance = Math.min(difference, 2 * Math.PI - difference)
    if (distance < bestDistance) {
      best = item
      bestDistance = distance
    }
  }
  return best
}

export function slotAngle(slot: Slot): number {
  return (slot / SLOTS) * 2 * Math.PI
}

/** Offset of a slot from the centre. */
export function slotOffset(slot: Slot, radiusX: number, radiusY: number): { x: number; y: number } {
  return { x: Math.sin(slotAngle(slot)) * radiusX, y: -Math.cos(slotAngle(slot)) * radiusY }
}
