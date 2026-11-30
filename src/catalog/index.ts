import type { Catalog } from '../domain/types'
import { base } from './base'
import { settings } from './settings'

/**
 * Blocks, connections and combinations are added only from results recorded in
 * grounding/experiments/, never from guesses. A combination is listed only if
 * that exact set of blocks was built and booted.
 */
export const catalog: Catalog = {
  base,
  settings,
  blocks: [
    {
      id: 'dhcp',
      label: 'DHCP client',
      category: 'Networking',
      what: 'Asks the network for an address for one network interface at boot, using the DHCP protocol.',
      why:
        'The network driver alone does not give the system an address. Without one, eth0 exists but stays ' +
        'unconfigured, and services on this system cannot be reached from outside.',
      config: { BR2_SYSTEM_DHCP: 'eth0' },
      changes: [{ part: 'network', value: 'Address by DHCP' }],
    },
    {
      id: 'dropbear',
      label: 'Dropbear SSH server',
      category: 'Services',
      what: 'A small SSH server. It starts by itself at boot and listens on port 22 for remote logins.',
      why:
        'Lets you log in over the network instead of at the console. Root has no password in this system, and ' +
        'Dropbear refuses blank passwords, so run passwd at the console before logging in remotely.',
      config: { BR2_PACKAGE_DROPBEAR: true },
    },
    {
      id: 'ext4',
      label: 'ext4 root filesystem',
      category: 'Filesystem',
      what:
        'Formats the root filesystem as ext4 instead of the default ext2. Among other things this adds a journal, ' +
        'a log of changes meant to help the filesystem recover after a crash.',
      why:
        'Choose it when you want journaling. The journal takes about 4 MiB of this 60 MiB image. Only the format on ' +
        'disk changes: the kernel here uses its ext4 driver for ext2 as well.',
      config: { BR2_TARGET_ROOTFS_EXT2_4: true },
      changes: [{ part: 'rootfs', value: 'ext4' }],
    },
  ],
  connections: [
    {
      between: ['dhcp', 'dropbear'],
      title: 'Remote login',
      explanation:
        'DHCP gives the system an address and Dropbear answers on it, so you can log in from another machine. ' +
        'Without DHCP, Dropbear still runs and listens, but connections from outside time out: running a service ' +
        'does not make it reachable.',
    },
  ],
  combinations: [
    {
      id: 'dhcp',
      label: 'Networked system (ext2)',
      blocks: ['dhcp'],
      requiredConnections: [],
      evidence: 'grounding/experiments/001-baseline.md',
    },
    {
      id: 'dhcp-ext4',
      label: 'Networked system (ext4)',
      blocks: ['dhcp', 'ext4'],
      requiredConnections: [],
      evidence: 'grounding/experiments/002-ext4.md',
    },
    {
      id: 'dhcp-dropbear',
      label: 'Networked system with remote login (ext2)',
      blocks: ['dhcp', 'dropbear'],
      requiredConnections: [['dhcp', 'dropbear']],
      evidence: 'grounding/experiments/003-dropbear.md',
    },
  ],
}
