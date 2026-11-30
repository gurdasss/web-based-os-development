import { describe, expect, it } from 'vitest'
import { fixtureCatalog } from '../test/fixtures'
import { mergeConfig, serializeConfig } from './config'

describe('config', () => {
  it('lets a block override the base', () => {
    const { config, conflicts } = mergeConfig(fixtureCatalog.base, fixtureCatalog.blocks)
    expect(conflicts).toEqual([])
    expect(config).toMatchObject({ BR2_BASE: true, BR2_OVERRIDABLE: 'a' })
  })

  it('serializes every value kind', () => {
    const text = serializeConfig(fixtureCatalog.base, {
      BR2_Y: true, BR2_N: false, BR2_NUM: 42, BR2_STR: 'say "hi" \\ bye', BR2_EMPTY: '',
    })
    expect(text.split('\n').slice(2)).toEqual([
      'BR2_Y=y', '# BR2_N is not set', 'BR2_NUM=42', 'BR2_STR="say \\"hi\\" \\\\ bye"', 'BR2_EMPTY=""', '',
    ])
  })

  it('refuses values that would inject extra lines', () => {
    expect(() => serializeConfig(fixtureCatalog.base, { BR2_X: 'a\nBR2_EVIL=y' })).toThrow('single line')
  })
})
