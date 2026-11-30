import { describe, expect, it } from 'vitest'
import { catalog } from '../catalog'
import { fixtureCatalog } from '../test/fixtures'
import { actionFor, compatibleBlocks, searchBlocks } from './search'

const find = (query: string) => searchBlocks(catalog.blocks, query).flatMap((group) => group.blocks.map((block) => block.id))

describe('searchBlocks', () => {
  it('lists everything by category when nothing is typed', () => {
    expect(searchBlocks(fixtureCatalog.blocks, ' ')).toMatchObject([
      { category: 'One', blocks: [{ id: 'a' }] },
      { category: 'Two', blocks: [{ id: 'b' }, { id: 'c' }] },
    ])
  })

  it('finds by name, category, option and description, names first', () => {
    expect(find('DROP')[0]).toBe('dropbear')
    expect(find('eth0')[0]).toBe('dhcp')
    expect(find('filesystem')[0]).toBe('ext4')
    expect(find('BR2_SYSTEM_DHCP')).toEqual(['dhcp'])
    expect(find('journal')).toEqual(['ext4'])
  })

  it('needs every word, in any order', () => {
    expect(find('server ssh')).toEqual(['dropbear'])
    expect(find('ssh ext4')).toEqual([])
  })
})

describe('wiring', () => {
  it('knows what a block can connect to', () => {
    expect(compatibleBlocks(fixtureCatalog, 'b').map(({ id }) => id)).toEqual(['a', 'c'])
    expect(compatibleBlocks(catalog, 'ext4')).toEqual([])
  })

  it('decides what choosing a block does', () => {
    const on = (id: string, from: string | null) =>
      actionFor(fixtureCatalog, { blocks: ['a', 'b'], connections: [['b', 'a']] }, id, from)
    expect(on('c', null)).toBe('add')
    expect(on('a', null)).toBe('none')
    expect(on('c', 'b')).toBe('add-connected')
    expect(on('c', 'a')).toBe('add')
    expect(on('a', 'b')).toBe('none')
    expect(actionFor(fixtureCatalog, { blocks: ['a', 'b'], connections: [] }, 'a', 'b')).toBe('connect')
  })
})
