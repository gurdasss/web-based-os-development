import { describe, expect, it } from 'vitest'
import { catalog as shipped } from '../catalog'
import { fixtureCatalog as catalog } from '../test/fixtures'
import { build, buildStatus, type BuildResult } from './build'
import type { Catalog, Design } from './types'

const design = (change: Partial<Design> = {}): Design => ({ choices: {}, blocks: [], settings: {}, ...change })
const run = (change: Partial<Design>, against: Catalog = catalog) => build(design(change), against)
const codes = (result: BuildResult) => (result.ok ? [] : result.issues.map((issue) => issue.code))

describe('build', () => {
  it('exports a tested system', () => {
    const result = run({ choices: { disk: 'fancy' }, blocks: ['b'] })
    expect(result).toMatchObject({ ok: true, combination: { id: 'fancy-b' }, custom: [] })
    expect(result.ok && result.config).toContain('BR2_FANCY=y\nBR2_NAME="x"\n# BR2_B is not set\n')
    expect(buildStatus(result)).toBe('Tested')
  })

  it('starts out tested: parts not mentioned are at their first choice', () => {
    expect(run({})).toEqual(run({ choices: { disk: 'plain' } }))
    expect(run({})).toMatchObject({ ok: true, combination: { id: 'plain' } })
    expect(build(design(), shipped).ok).toBe(true)
  })

  it('does not depend on the order blocks were placed', () => {
    expect(run({ blocks: ['c', 'a'] })).toEqual(run({ blocks: ['a', 'c'] }))
    expect(run({ blocks: ['a', 'c'] }).ok).toBe(true)
  })

  it('refuses systems nobody has booted', () => {
    for (const change of [{ blocks: ['a'] }, { choices: { disk: 'fancy' } }, { choices: { disk: 'fancy' }, blocks: ['a', 'c'] }]) {
      expect(codes(run(change))).toEqual(['not-tested'])
    }
  })

  it('says what a block needs instead of only that it is not tested', () => {
    const result = run({ blocks: ['b'] })
    expect(result).toMatchObject({ issues: [{ code: 'link-not-met', message: 'Block B needs Disk set to Fancy.' }] })
    expect(buildStatus(result)).toBe('Needs Fancy')
  })

  it('refuses unknown blocks and choices', () => {
    expect(codes(run({ blocks: ['nope'] }))).toEqual(['unknown-block'])
    expect(codes(run({ choices: { disk: 'nope' } }))).toEqual(['unknown-choice'])
    expect(codes(run({ choices: { nope: 'plain' } }))).toEqual(['unknown-choice'])
    expect(codes(run({ choices: { fixed: 'x' } }))).toEqual(['unknown-choice'])
  })

  it('never exports conflicting options', () => {
    const conflicting: Catalog = {
      ...catalog,
      blocks: catalog.blocks.map((b) => (b.id === 'b' ? { ...b, config: { BR2_FANCY: false } } : b)),
    }
    expect(codes(run({ choices: { disk: 'fancy' }, blocks: ['b'] }, conflicting))).toEqual(['config-conflict'])
  })

  it('reports an empty catalog', () => {
    expect(codes(run({}, { ...shipped, combinations: [] }))).toEqual(['catalog-empty'])
  })
})

describe('settings', () => {
  const fancy = { choices: { disk: 'fancy' }, blocks: ['b'] }

  it('export nothing extra at their defaults', () => {
    expect(run({ ...fancy, settings: { size: '60', name: 'x' } })).toEqual(run(fancy))
  })

  it('are exported and reported when changed', () => {
    const result = run({ ...fancy, settings: { size: '80', name: 'z' } })
    expect(result).toMatchObject({ ok: true, custom: ['Size: 80 MiB', 'Name: z'] })
    expect(result.ok && result.config).toContain('BR2_NAME="z"')
    expect(result.ok && result.config).toContain('BR2_SIZE="80M"')
    expect(buildStatus(result)).toBe('Tested, custom settings')
  })

  it('are refused outside their limits', () => {
    for (const size of ['9', '101', '', '6e1', '-60', '60.5', ' 60', '060']) {
      expect(codes(run({ settings: { size } }))).toEqual(['invalid-setting'])
    }
    expect(codes(run({ ...fancy, settings: { name: 'A b' } }))).toEqual(['invalid-setting'])
  })

  it('of a choice that is not made are ignored', () => {
    expect(run({ settings: { name: '$(x)' } })).toMatchObject({ ok: true, custom: [] })
  })

  it('never let shell syntax through in the shipped catalog', () => {
    const bad = ['$(id)', '`id`', 'a;b', 'a b', 'a"b', "a'b", 'a\\b', 'a\nb', 'a|b', 'a/b', 'a&b', '$HOME', '', '-a', 'a\n']
    for (const value of bad) {
      for (const { id } of shipped.settings) {
        expect(codes(run({ settings: { [id]: value } }, shipped))).toEqual(['invalid-setting'])
      }
    }
  })
})
