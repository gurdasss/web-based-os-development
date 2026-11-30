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
        parts: [
          {
            id: 'disk', label: 'Disk', what: 'What the disk is.', options: { BR2_BASE: true, BR2_SIZE: '60M' },
            choices: [
              { id: 'plain', label: 'Plain', what: 'A plain disk.', config: {} },
              { id: 'fancy', label: 'Fancy', what: 'A fancy disk.', config: { BR2_FANCY: true, BR2_NAME: 'x' } },
            ],
          },
          { id: 'fixed', label: 'Fixed', value: 'Always', what: 'What fixed is.', options: {} },
        ],
      },
    ],
  },
  settings: [
    {
      id: 'size', owner: { kind: 'part', id: 'disk' }, label: 'Size', help: 'Size help.', option: 'BR2_SIZE',
      default: '60', kind: 'mebibytes', min: 10, max: 100,
    },
    {
      id: 'name', owner: { kind: 'part', id: 'disk', choice: 'fancy' }, label: 'Name', help: 'Name help.', option: 'BR2_NAME',
      default: 'x', kind: 'text', pattern: /^[a-z]+$/, rule: 'Lowercase letters only.', maxLength: 10,
    },
  ],
  blocks: [
    {
      id: 'a', label: 'Block A', category: 'One', what: 'What A is.', why: 'Why A.',
      config: { BR2_A: true, BR2_OVERRIDABLE: 'a' },
    },
    { id: 'b', label: 'Block B', category: 'Two', what: 'What B is.', why: 'Why B.', config: { BR2_B: false } },
    { id: 'c', label: 'Block C', category: 'Two', what: 'What C is.', why: 'Why C.', config: { BR2_C: true } },
  ],
  links: [
    { id: 'b-fancy', block: 'b', part: 'disk', choice: 'fancy', title: 'B on fancy', explanation: 'What B gets from a fancy disk.' },
  ],
  combinations: [
    { id: 'plain', label: 'Plain', choices: { disk: 'plain' }, blocks: [], evidence: 'test' },
    { id: 'ac', label: 'A and C', choices: { disk: 'plain' }, blocks: ['a', 'c'], evidence: 'test' },
    { id: 'fancy-b', label: 'Fancy with B', choices: { disk: 'fancy' }, blocks: ['b'], evidence: 'test' },
  ],
}
