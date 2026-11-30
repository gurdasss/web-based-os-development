import { describe, expect, it } from 'vitest'
import { catalog } from '../catalog'
import { fixtureCatalog } from '../test/fixtures'
import type { BlockDefinition } from '../domain/types'
import { itemAt, pieItems, SLOTS } from './layout'

const blocks = (count: number, category = (i: number) => `Category ${i}`): BlockDefinition[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `b${i}`, label: `B${i}`, category: category(i), what: '', why: '', config: {},
  }))

describe('pieItems', () => {
  it('keeps the shipped directions: networking up, services right, filesystem left', () => {
    expect(Object.fromEntries(pieItems(catalog.blocks).map((item) => [item.category, item.slot]))).toEqual({
      Networking: 0, Services: 2, Filesystem: 6,
    })
  })

  it('offers a lone block directly and groups the rest', () => {
    expect(pieItems(fixtureCatalog.blocks)).toMatchObject([
      { kind: 'block', block: 'a' },
      { kind: 'group', label: 'Two', items: [{ block: 'b', slot: 0 }, { block: 'c', slot: 2 }] },
    ])
  })

  it('reaches every block exactly once, with distinct slots, at any size', () => {
    for (const source of [blocks(1), blocks(8), blocks(9), blocks(30), blocks(20, () => 'Same')]) {
      const found: string[] = []
      const walk = (items: ReturnType<typeof pieItems>) => {
        expect(items.length).toBeLessThanOrEqual(SLOTS)
        expect(new Set(items.map((item) => item.slot)).size).toBe(items.length)
        for (const item of items) {
          expect(item.slot).toBeTypeOf('number')
          if (item.kind === 'block') found.push(item.block)
          else walk(item.items)
        }
      }
      walk(pieItems(source))
      expect(found.sort()).toEqual(source.map((block) => block.id).sort())
    }
  })
})

describe('itemAt', () => {
  const items = pieItems(catalog.blocks)
  it('picks by direction at any distance', () => {
    expect(itemAt(items, 0, -40)?.category).toBe('Networking')
    expect(itemAt(items, 900, 60)?.category).toBe('Services')
    expect(itemAt(items, -60, -10)?.category).toBe('Filesystem')
  })
  it('picks nothing in the middle or towards an empty side', () => {
    expect(itemAt(items, 5, 5)).toBeNull()
    expect(itemAt(items, 0, 100)).toBeNull()
  })
})
