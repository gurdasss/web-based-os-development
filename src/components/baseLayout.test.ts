import { describe, expect, it } from 'vitest'
import { baseRegion } from './baseLayout'

describe('baseRegion', () => {
  const block = (x: number, y: number) => ({ x, y, width: 200, height: 50 })

  it('is the same wherever blocks fit in the open area', () => {
    expect(baseRegion([block(100, 120)], 4)).toEqual(baseRegion([], 4))
  })

  it('grows around far blocks and keeps the foundation below them', () => {
    const { region, foundationTop } = baseRegion([block(-500, -300), block(1500, 900)], 4)
    expect(region.x).toBeLessThan(-500)
    expect(region.y).toBeLessThan(-300)
    expect(region.x + region.width).toBeGreaterThan(1700)
    expect(region.y + foundationTop).toBeGreaterThan(950)
    expect(region.height).toBeGreaterThan(foundationTop)
  })
})
