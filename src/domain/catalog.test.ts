import { describe, expect, it } from 'vitest'
import { catalog as shipped } from '../catalog'
import { fixtureCatalog as catalog } from '../test/fixtures'
import { activeLinks, checkCatalog, defaultChoices } from './catalog'

describe('checkCatalog', () => {
  it('accepts the shipped catalog', () => expect(checkCatalog(shipped)).toEqual([]))
  it('accepts the fixtures', () => expect(checkCatalog(catalog)).toEqual([]))

  it('reports mistakes in blocks, links and combinations', () => {
    expect(
      checkCatalog({
        ...catalog,
        blocks: [...catalog.blocks, { ...catalog.blocks[0]!, config: { FOO: true } }],
        links: [{ ...catalog.links[0]!, choice: 'nope' }],
        combinations: [
          { id: 'x', label: '', choices: {}, blocks: ['zzz'], evidence: '' },
          { id: 'y', label: '', choices: { disk: 'plain', fixed: 'x' }, blocks: [], evidence: 'test' },
          { id: 'z', label: '', choices: { disk: 'plain' }, blocks: ['b'], evidence: 'test' },
        ],
      }),
    ).toEqual([
      'Duplicate block "a"',
      'Block "a": invalid option "FOO"',
      'Link "b-fancy": its block, part or choice does not exist',
      'Combination "x" has no grounding evidence',
      'Combination "x": unknown block "zzz"',
      'Combination "x": no choice for part "disk"',
      'Combination "y": part "fixed" has no choices',
      'Combination "z": link "b-fancy" is not met',
    ])
  })

  it('reports mistakes in parts and settings', () => {
    const [size, name] = [catalog.settings[0]!, catalog.settings[1]!]
    const disk = catalog.base.layers[0]!.parts[0]!
    expect(
      checkCatalog({
        ...catalog,
        base: { ...catalog.base, layers: [{ label: '', parts: [{ ...disk, value: 'both', options: { BR2_BASE: false, BR2_SIZE: '60M' } }] }] },
        settings: [{ ...size, default: '5' }, { ...name, owner: { kind: 'part', id: 'disk', choice: 'nope' }, option: 'BR2_B' }],
      }),
    ).toEqual([
      'Part "disk" needs either a value or choices',
      'Part "disk": BR2_BASE differs from the base',
      'Setting "size": its default breaks its own rule',
      'Setting "size": its owner does not have BR2_SIZE at the default',
      'Setting "name": its owner does not exist',
    ])
  })
})

it('links follow the choices', () => {
  expect(activeLinks(catalog, { choices: {}, blocks: ['a'] })).toEqual([])
  expect(activeLinks(catalog, { choices: {}, blocks: ['b'] })).toMatchObject([{ met: false }])
  expect(activeLinks(catalog, { choices: { disk: 'fancy' }, blocks: ['b'] })).toMatchObject([{ met: true }])
  expect(defaultChoices(shipped)).toEqual({ rootfs: 'ext2', network: 'dhcp' })
})
