import { describe, expect, it } from 'vitest'
import { build } from '../domain/build'
import type { BlockPair } from '../domain/types'
import { catalog } from '.'

const experiments = Object.keys(import.meta.glob('/grounding/experiments/*.md'))
const exported = (blocks: string[], connections: BlockPair[] = []) => {
  const result = build({ blocks, connections }, catalog)
  return result.ok ? result.config.split('\n').filter((line) => /^(BR2_|# BR2_)/.test(line)).sort() : result.issues.map((i) => i.code)
}

// configs/qemu_x86_64_defconfig, Buildroot 2026.02.3
const upstream = `BR2_x86_64=y
BR2_PACKAGE_HOST_LINUX_HEADERS_CUSTOM_6_18=y
BR2_GLOBAL_PATCH_DIR="board/qemu/patches"
BR2_DOWNLOAD_FORCE_CHECK_HASHES=y
BR2_SYSTEM_DHCP="eth0"
BR2_ROOTFS_POST_BUILD_SCRIPT="board/qemu/x86_64/post-build.sh"
BR2_ROOTFS_POST_IMAGE_SCRIPT="board/qemu/post-image.sh"
BR2_ROOTFS_POST_SCRIPT_ARGS="$(BR2_DEFCONFIG)"
BR2_LINUX_KERNEL=y
BR2_LINUX_KERNEL_CUSTOM_VERSION=y
BR2_LINUX_KERNEL_CUSTOM_VERSION_VALUE="6.18.7"
BR2_LINUX_KERNEL_USE_CUSTOM_CONFIG=y
BR2_LINUX_KERNEL_CUSTOM_CONFIG_FILE="board/qemu/x86_64/linux.config"
BR2_LINUX_KERNEL_NEEDS_HOST_LIBELF=y
BR2_TARGET_ROOTFS_EXT2=y
# BR2_TARGET_ROOTFS_TAR is not set
BR2_PACKAGE_HOST_QEMU=y
BR2_PACKAGE_HOST_QEMU_SYSTEM_MODE=y`.split('\n')

describe('shipped catalog', () => {
  it('cites evidence that exists', () => {
    for (const { evidence } of catalog.combinations) expect(experiments).toContain(`/${evidence}`)
  })

  it('exports the configs that were booted', () => {
    expect(exported(['dhcp'])).toEqual([...upstream].sort())
    expect(exported(['ext4', 'dhcp'])).toEqual([...upstream, 'BR2_TARGET_ROOTFS_EXT2_4=y'].sort())
    expect(exported(['dropbear', 'dhcp'], [['dropbear', 'dhcp']])).toEqual([...upstream, 'BR2_PACKAGE_DROPBEAR=y'].sort())
  })

  it('refuses an SSH server that is not connected or has no network', () => {
    expect(exported(['dropbear', 'dhcp'])).toEqual(['missing-connection'])
    expect(exported(['dropbear'])).toEqual(['no-matching-combination'])
  })

  it('refuses sets nobody has booted', () => {
    expect(exported(['dhcp', 'dropbear', 'ext4'], [['dhcp', 'dropbear']])).toEqual(['no-matching-combination'])
    expect(exported(['ext4'])).toEqual(['no-matching-combination'])
  })
})
