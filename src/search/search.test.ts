import { describe, expect, it } from 'vitest'
import { catalog } from '../catalog'
import { fixtureCatalog } from '../test/fixtures'
import { search, searchEntries } from './search'

const entries = searchEntries(catalog, { choices: {}, blocks: [] })
const find = (query: string) => search(entries, query).flatMap((group) => group.entries.map((entry) => entry.key))

describe('search', () => {
  it('lists everything by category when nothing is typed', () => {
    expect(search(searchEntries(fixtureCatalog, { choices: {}, blocks: [] }), ' ').map((g) => [g.category, g.entries.length])).toEqual([
      ['One', 1], ['Two', 2], ['Base system', 3],
    ])
  })

  it('finds blocks and choices by name, option and description, names first', () => {
    expect(find('DROP')[0]).toBe('block dropbear')
    expect(find('ext4')[0]).toBe('choice rootfs ext4')
    expect(find('dhcp')[0]).toBe('choice network dhcp')
    expect(find('kernel')[0]).toBe('part kernel')
    expect(find('BR2_SYSTEM_DHCP')).toEqual(['choice network dhcp'])
    expect(find('ssh server')).toEqual(['block dropbear'])
    expect(find('ssh glibc')).toEqual([])
  })

  it('marks what is already so', () => {
    const current = searchEntries(catalog, { choices: { rootfs: 'ext4' }, blocks: ['dropbear'] })
      .filter((entry) => entry.current && entry.pick.kind !== 'part').map((entry) => entry.key)
    expect(current).toEqual(['block dropbear', 'choice rootfs ext4', 'choice network dhcp'])
  })
})
