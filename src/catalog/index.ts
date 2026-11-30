import type { Catalog } from '../domain/types'
import { base } from './base'
import { settings } from './settings'

/**
 * Content is added only from results recorded in grounding/experiments/, never
 * from guesses. A combination is listed only if exactly that system was built
 * and booted.
 */
export const catalog: Catalog = {
  base,
  settings,
  blocks: [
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
  ],
  links: [
    {
      id: 'remote-login',
      block: 'dropbear',
      part: 'network',
      choice: 'dhcp',
      title: 'Remote login',
      explanation:
        'DHCP gives the system an address and Dropbear answers on it, so you can log in from another machine. ' +
        'Without an address, Dropbear still runs and listens, but connections from outside time out: running a ' +
        'service does not make it reachable.',
    },
  ],
  combinations: [
    {
      id: 'baseline',
      label: 'Networked system',
      choices: { rootfs: 'ext2', network: 'dhcp' },
      blocks: [],
      evidence: 'grounding/experiments/001-baseline.md',
    },
    {
      id: 'ext4',
      label: 'Networked system on ext4',
      choices: { rootfs: 'ext4', network: 'dhcp' },
      blocks: [],
      evidence: 'grounding/experiments/002-ext4.md',
    },
    {
      id: 'dropbear',
      label: 'Networked system with remote login',
      choices: { rootfs: 'ext2', network: 'dhcp' },
      blocks: ['dropbear'],
      evidence: 'grounding/experiments/003-dropbear.md',
    },
  ],
}
