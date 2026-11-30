import { describe, expect, it } from 'vitest'
import { catalog as shipped } from '../catalog'
import { fixtureCatalog as catalog } from '../test/fixtures'
import { build, type BuildResult } from './build'
import type { Arrangement, Catalog } from './types'

const codes = (result: BuildResult) => (result.ok ? [] : result.issues.map((issue) => issue.code))
const run = (arrangement: Arrangement, against: Catalog = catalog) => build(arrangement, against)

describe('build', () => {
  it('exports a known-good, fully connected arrangement', () => {
    const result = run({ blocks: ['a', 'b'], connections: [['a', 'b']] })
    expect(result).toMatchObject({ ok: true, combination: { id: 'ab' } })
    expect(result.ok && result.config).toContain('BR2_A=y\n# BR2_B is not set\n')
  })

  it('ignores connection direction and placement order', () => {
    const forward = run({ blocks: ['a', 'b'], connections: [['a', 'b']] })
    expect(run({ blocks: ['b', 'a'], connections: [['b', 'a']] })).toEqual(forward)
  })

  it('requires the connections of the matched combination', () => {
    expect(codes(run({ blocks: ['a', 'b'], connections: [] }))).toEqual(['missing-connection'])
  })

  it('allows described connections that are not required', () => {
    expect(run({ blocks: ['a', 'b', 'c'], connections: [['a', 'b'], ['b', 'c']] }).ok).toBe(true)
  })

  it('flags connections the catalog does not describe', () => {
    expect(codes(run({ blocks: ['a', 'b', 'c'], connections: [['a', 'b'], ['a', 'c']] }))).toEqual([
      'unknown-connection',
    ])
  })

  it('rejects subsets and unverified block sets', () => {
    expect(codes(run({ blocks: ['a'], connections: [] }))).toEqual(['no-matching-combination'])
    expect(codes(run({ blocks: ['b', 'c'], connections: [['b', 'c']] }))).toEqual(['no-matching-combination'])
  })

  it('rejects unknown blocks and an empty canvas', () => {
    expect(codes(run({ blocks: ['nope'], connections: [] }))).toContain('unknown-block')
    expect(codes(run({ blocks: [], connections: [] }))).toEqual(['canvas-empty'])
  })

  it('never exports conflicting options', () => {
    const conflicting: Catalog = {
      ...catalog,
      blocks: catalog.blocks.map((b) => (b.id === 'b' ? { ...b, config: { BR2_A: false } } : b)),
    }
    expect(codes(run({ blocks: ['a', 'b'], connections: [['a', 'b']] }, conflicting))).toEqual(['config-conflict'])
  })

  it('reports an empty catalog', () => {
    expect(codes(run({ blocks: [], connections: [] }, { ...shipped, combinations: [] }))).toEqual(['catalog-empty'])
  })

  describe('settings', () => {
    const ab: Arrangement = { blocks: ['a', 'b'], connections: [['a', 'b']] }

    it('exports nothing extra and reports nothing at the defaults', () => {
      expect(build(ab, catalog, { size: '60', name: 'a' })).toEqual(run(ab))
      expect(run(ab)).toMatchObject({ ok: true, custom: [] })
    })

    it('exports changed settings and says which', () => {
      const result = build(ab, catalog, { size: '80', name: 'z' })
      expect(result).toMatchObject({ ok: true, custom: ['Size: 80 MiB', 'Name: z'] })
      expect(result.ok && result.config).toContain('BR2_OVERRIDABLE="z"')
      expect(result.ok && result.config).toContain('BR2_SIZE="80M"')
    })

    it('refuses values outside the limits', () => {
      for (const size of ['9', '101', '', '6e1', '-60', '60.5', ' 60', '060']) {
        expect(codes(build(ab, catalog, { size }))).toEqual(['invalid-setting'])
      }
      expect(codes(build(ab, catalog, { name: 'A b' }))).toEqual(['invalid-setting'])
    })

    it('ignores settings of blocks that are not placed', () => {
      const bOnly: Catalog = {
        ...catalog, combinations: [{ id: 'b', label: 'B', blocks: ['b'], requiredConnections: [], evidence: 'test' }],
      }
      expect(build({ blocks: ['b'], connections: [] }, bOnly, { name: '$(x)' })).toMatchObject({ ok: true, custom: [] })
    })

    it('never lets shell syntax through the shipped settings', () => {
      const bad = ['$(id)', '`id`', 'a;b', 'a b', 'a"b', "a'b", 'a\nb', 'a|b', 'a/b', 'a&b', '$HOME', '', '-a', 'a\n']
      for (const value of bad) {
        for (const id of shipped.settings.map((setting) => setting.id)) {
          expect(codes(build({ blocks: ['dhcp'], connections: [] }, shipped, { [id]: value }))).toEqual(['invalid-setting'])
        }
      }
    })
  })
})
