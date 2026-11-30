import type { BaseConfig } from '../domain/types'

/**
 * configs/qemu_x86_64_defconfig from Buildroot 2026.02.3, minus BR2_SYSTEM_DHCP,
 * which is the Network part's "dhcp" choice. It names files and symbols of that
 * release, so keep the version in sync with grounding/setup.sh and re-copy the
 * defconfig when bumping it.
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
  // What that resolves to, from grounding/experiments/ (001; ext4: 002; network: 004).
  layers: [
    {
      label: 'Userland',
      parts: [
        {
          id: 'init',
          label: 'Init system',
          value: 'BusyBox init',
          what: 'The first program the kernel starts. It runs the startup scripts, which start logging, the network and scheduled tasks, and then offers a login.',
          options: { BR2_INIT_BUSYBOX: true },
        },
        {
          id: 'shell',
          label: 'Shell and tools',
          value: 'BusyBox 1.37.0',
          what: 'One small program that provides the command line and the everyday Unix commands.',
          options: { BR2_PACKAGE_BUSYBOX: true, BR2_SYSTEM_BIN_SH_BUSYBOX: true },
        },
        {
          id: 'hostname',
          label: 'Hostname',
          value: 'buildroot',
          what: 'The name this system gives itself.',
          options: { BR2_TARGET_GENERIC_HOSTNAME: 'buildroot' },
        },
        {
          id: 'rootfs',
          label: 'Root filesystem',
          what: 'The disk image that holds every file of the system. The choice is only about its format on disk: the kernel here uses its ext4 driver for both.',
          choices: [
            { id: 'ext2', label: 'ext2', what: 'The simplest format, without a journal.', config: {} },
            {
              id: 'ext4',
              label: 'ext4',
              what: 'Adds, among other things, a journal: a log of changes meant to help the filesystem recover after a crash. It takes about 4 MiB of a 60 MiB image.',
              config: { BR2_TARGET_ROOTFS_EXT2_4: true },
            },
          ],
          options: { BR2_TARGET_ROOTFS_EXT2: true, BR2_TARGET_ROOTFS_EXT2_SIZE: '60M' },
        },
        {
          id: 'network',
          label: 'Network',
          what: 'How the system gets its network address. The kernel has a driver for the network card either way.',
          choices: [
            {
              id: 'dhcp',
              label: 'DHCP',
              what: 'Asks the network for an address at boot, using the DHCP protocol.',
              config: { BR2_SYSTEM_DHCP: 'eth0' },
            },
            {
              id: 'none',
              label: 'No address',
              what: 'The interface exists but stays unconfigured, so nothing on this system can be reached from outside.',
              config: {},
            },
          ],
          options: {},
        },
      ],
    },
    {
      label: 'C library',
      parts: [
        {
          id: 'libc',
          label: 'C library',
          value: 'glibc 2.42',
          what: 'The code programs share to ask the kernel for things such as files, memory and network access.',
          options: { BR2_TOOLCHAIN_BUILDROOT_GLIBC: true },
        },
      ],
    },
    {
      label: 'Kernel',
      parts: [
        {
          id: 'kernel',
          label: 'Linux kernel',
          value: 'Linux 6.18.7',
          what: 'Runs the hardware and shares it between programs. Configured here for the QEMU machine.',
          options: {
            BR2_LINUX_KERNEL: true,
            BR2_LINUX_KERNEL_CUSTOM_VERSION_VALUE: '6.18.7',
            BR2_LINUX_KERNEL_CUSTOM_CONFIG_FILE: 'board/qemu/x86_64/linux.config',
          },
        },
      ],
    },
    {
      label: 'Machine',
      parts: [
        {
          id: 'machine',
          label: 'Machine',
          value: 'x86_64 PC in QEMU',
          what: 'The computer this system is built for: a 64-bit PC emulated by QEMU. It has not been tried on physical hardware.',
          options: { BR2_x86_64: true },
        },
      ],
    },
  ],
}
