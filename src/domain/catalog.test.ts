import { describe, expect, it } from 'vitest'
import { catalog as shipped } from '../catalog'
import { fixtureCatalog } from '../test/fixtures'
import { checkCatalog, findPart, partChange } from './catalog'

describe('checkCatalog', () => {
  it('accepts the shipped catalog', () => expect(checkCatalog(shipped)).toEqual([]))
  it('accepts the fixtures', () => expect(checkCatalog(fixtureCatalog)).toEqual([]))

  it('reports authoring mistakes', () => {
    const problems = checkCatalog({
      ...fixtureCatalog,
      blocks: [...fixtureCatalog.blocks, { ...fixtureCatalog.blocks[0]!, changes: [], config: { FOO: true } }],
      connections: [{ between: ['a', 'zzz'], title: '', explanation: '' }],
      combinations: [{ id: 'x', label: 'X', blocks: ['a'], requiredConnections: [['a', 'b']], evidence: '' }],
    })
    expect(problems).toEqual([
      'Duplicate block id "a"',
      'Block "a": invalid option "FOO"',
      'Connection ["a","zzz"]: unknown block "zzz"',
      'Combination "x" has no grounding evidence',
      'Combination "x": undescribed connection ["a","b"]',
      'Combination "x": connection ["a","b"] leaves the combination',
    ])
  })
})

describe('base parts', () => {
  it('reports unknown parts and options that contradict the base', () => {
    const { base, blocks } = fixtureCatalog
    expect(
      checkCatalog({
        ...fixtureCatalog,
        base: { ...base, layers: [{ label: 'L', parts: [{ id: 'other', label: '', value: '', what: '', options: { BR2_BASE: false } }] }] },
        blocks,
      }),
    ).toEqual(['Base part "other": BR2_BASE differs from the base', 'Block "a": unknown base part "part"'])
  })

  it('follow the blocks that are placed', () => {
    expect(partChange(fixtureCatalog, 'part', ['b'])).toBeNull()
    expect(partChange(fixtureCatalog, 'part', ['b', 'a'])).toMatchObject({ block: { id: 'a' }, value: 'fancy' })
    expect(findPart(fixtureCatalog, 'nope')).toBeUndefined()
    expect(partChange(shipped, 'rootfs', ['ext4'])?.value).toContain('ext4')
  })
})
