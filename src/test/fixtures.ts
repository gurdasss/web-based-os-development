import type { Catalog } from '../domain/types'

/** Made-up catalog for tests. Not real Buildroot options; never import it from app code. */
export const fixtureCatalog: Catalog = {
  base: {
    buildrootVersion: '0000.00',
    defconfigName: 'test_defconfig',
    config: { BR2_BASE: true, BR2_OVERRIDABLE: 'base' },
    layers: [
      {
        label: 'Layer',
        parts: [{ id: 'part', label: 'Part', value: 'plain', what: 'What the part is.', options: { BR2_BASE: true, BR2_DEFAULTED: true, BR2_SIZE: '60M' } }],
      },
    ],
  },
  settings: [
    {
      id: 'size', owner: { kind: 'part', id: 'part' }, label: 'Size', help: 'Size help.', option: 'BR2_SIZE',
      default: '60', kind: 'mebibytes', min: 10, max: 100,
    },
    {
      id: 'name', owner: { kind: 'block', id: 'a' }, label: 'Name', help: 'Name help.', option: 'BR2_OVERRIDABLE',
      default: 'a', kind: 'text', pattern: /^[a-z]+$/, rule: 'Lowercase letters only.', maxLength: 10,
    },
  ],
  blocks: [
    {
      id: 'a', label: 'Block A', category: 'One', what: 'What A is.', why: 'Why A.',
      config: { BR2_A: true, BR2_OVERRIDABLE: 'a' }, changes: [{ part: 'part', value: 'fancy' }],
    },
    { id: 'b', label: 'Block B', category: 'Two', what: 'What B is.', why: 'Why B.', config: { BR2_B: false } },
    { id: 'c', label: 'Block C', category: 'Two', what: 'What C is.', why: 'Why C.', config: { BR2_C: 3 } },
  ],
  connections: [
    { between: ['a', 'b'], title: 'A with B', explanation: 'What A and B provide.' },
    { between: ['b', 'c'], title: 'B with C', explanation: 'What B and C provide.' },
  ],
  combinations: [
    { id: 'ab', label: 'A + B', blocks: ['a', 'b'], requiredConnections: [['a', 'b']], evidence: 'test' },
    { id: 'abc', label: 'A + B + C', blocks: ['a', 'b', 'c'], requiredConnections: [['a', 'b']], evidence: 'test' },
  ],
}
