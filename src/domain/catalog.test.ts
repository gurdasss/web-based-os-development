import { describe, expect, it } from 'vitest'
import { catalog as shipped } from '../catalog'
import { fixtureCatalog } from '../test/fixtures'
import { checkCatalog } from './catalog'

describe('checkCatalog', () => {
  it('accepts the shipped catalog', () => expect(checkCatalog(shipped)).toEqual([]))
  it('accepts the fixtures', () => expect(checkCatalog(fixtureCatalog)).toEqual([]))

  it('reports authoring mistakes', () => {
    const problems = checkCatalog({
      ...fixtureCatalog,
      blocks: [...fixtureCatalog.blocks, { ...fixtureCatalog.blocks[0]!, config: { FOO: true } }],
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
