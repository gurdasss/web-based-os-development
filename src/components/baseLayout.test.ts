import { describe, expect, it } from 'vitest'
import { baseLayout } from './baseLayout'

describe('baseLayout', () => {
  const block = (x: number, y: number) => ({ x, y, width: 200, height: 50 })

  it('is the same wherever blocks fit in the open area', () => {
    expect(baseLayout([block(100, 120)], [2, 1])).toEqual(baseLayout([], [2, 1]))
  })

  it('grows around far blocks and keeps the parts below them, inside the region', () => {
    const { region, foundation, parts } = baseLayout([block(-500, -300), block(1500, 900)], [5, 1])
    expect(region.x).toBeLessThan(-500)
    expect(region.y).toBeLessThan(-300)
    expect(region.x + region.width).toBeGreaterThan(1700)
    expect(foundation).toBeGreaterThan(950)
    expect(parts.map((layer) => layer.length)).toEqual([5, 1])
    for (const part of parts.flat()) {
      expect(part.y).toBeGreaterThan(foundation)
      expect(part.x).toBeGreaterThan(region.x)
      expect(part.x + part.width).toBeLessThan(region.x + region.width)
      expect(part.y + part.height).toBeLessThan(region.y + region.height)
    }
  })
})
