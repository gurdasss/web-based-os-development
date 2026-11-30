import type { BaseConfig } from '../domain/types'

/**
 * configs/qemu_x86_64_defconfig from Buildroot 2026.02.3, minus BR2_SYSTEM_DHCP,
 * which is the "dhcp" block (see grounding/experiments/004-no-dhcp.md).
 * It names files and symbols of that release, so keep the version in sync with
 * grounding/setup.sh and re-copy the defconfig when bumping it.
 */
export const base: BaseConfig = {
  buildrootVersion: '2026.02.3',
  defconfigName: 'qemu_x86_64_defconfig',
  config: {
    BR2_x86_64: true,
    BR2_PACKAGE_HOST_LINUX_HEADERS_CUSTOM_6_18: true,
    BR2_GLOBAL_PATCH_DIR: 'board/qemu/patches',
    BR2_DOWNLOAD_FORCE_CHECK_HASHES: true,
    BR2_ROOTFS_POST_BUILD_SCRIPT: 'board/qemu/x86_64/post-build.sh',
    BR2_ROOTFS_POST_IMAGE_SCRIPT: 'board/qemu/post-image.sh',
    BR2_ROOTFS_POST_SCRIPT_ARGS: '$(BR2_DEFCONFIG)',
    BR2_LINUX_KERNEL: true,
    BR2_LINUX_KERNEL_CUSTOM_VERSION: true,
    BR2_LINUX_KERNEL_CUSTOM_VERSION_VALUE: '6.18.7',
    BR2_LINUX_KERNEL_USE_CUSTOM_CONFIG: true,
    BR2_LINUX_KERNEL_CUSTOM_CONFIG_FILE: 'board/qemu/x86_64/linux.config',
    BR2_LINUX_KERNEL_NEEDS_HOST_LIBELF: true,
    BR2_TARGET_ROOTFS_EXT2: true,
    BR2_TARGET_ROOTFS_TAR: false,
    BR2_PACKAGE_HOST_QEMU: true,
    BR2_PACKAGE_HOST_QEMU_SYSTEM_MODE: true,
  },
}
