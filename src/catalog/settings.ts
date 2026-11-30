import type { Setting } from '../domain/types'

/**
 * Buildroot pastes these values into shell commands while building (see
 * skeleton-init-common.mk and ifupdown-scripts.mk), and projects can come from
 * other people. Text patterns must therefore only admit plain characters.
 */
export const settings: readonly Setting[] = [
  {
    id: 'hostname',
    owner: { kind: 'part', id: 'hostname' },
    label: 'Hostname',
    help: 'The name this system gives itself, shown at the login prompt.',
    option: 'BR2_TARGET_GENERIC_HOSTNAME',
    default: 'buildroot',
    kind: 'text',
    pattern: /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/,
    rule: 'Use 1 to 63 lowercase letters, digits and hyphens, not starting or ending with a hyphen.',
    maxLength: 63,
  },
  {
    id: 'rootfs-size',
    owner: { kind: 'part', id: 'rootfs' },
    label: 'Image size',
    help: 'Size of the disk image. The system itself needs only a few MiB; the rest is free space.',
    option: 'BR2_TARGET_ROOTFS_EXT2_SIZE',
    default: '60',
    kind: 'mebibytes',
    // Checked with Buildroot's mkfs on the dropbear system, as ext2 and ext4.
    min: 16,
    max: 4096,
  },
  {
    id: 'dhcp-interface',
    owner: { kind: 'part', id: 'network', choice: 'dhcp' },
    label: 'Network interface',
    help: 'The interface to ask for an address on. In the QEMU machine it is eth0; another name leaves the system without an address.',
    option: 'BR2_SYSTEM_DHCP',
    default: 'eth0',
    kind: 'text',
    pattern: /^(?!lo$)[a-z][a-z0-9_-]{0,14}$/,
    rule: 'Use up to 15 lowercase letters, digits, hyphens and underscores, starting with a letter. lo is not allowed.',
    maxLength: 15,
  },
]
