# 001: Baseline

- Date: 2026-11-30
- Buildroot version: 2026.02.3
- Starting point: unmodified `qemu_x86_64_defconfig`
- The one change made: none
- Clean rebuild: no. The output tree was new, but the build was resumed after two
  out-of-memory kills (see "What broke"); `host-gcc-initial` was restarted from scratch.

## Defconfig difference
None: `make savedefconfig` output is identical to `configs/qemu_x86_64_defconfig`.

What the defconfig resolves to, from the full `.config`:

| Area | Value |
|---|---|
| Init system | BusyBox (`BR2_INIT_BUSYBOX=y`) |
| Shell | BusyBox (`BR2_SYSTEM_BIN_SH_BUSYBOX=y`), BusyBox 1.37.0 |
| C library | glibc (`BR2_TOOLCHAIN_BUILDROOT_GLIBC=y`), 2.42 |
| Compiler | GCC 14.3.0, built by Buildroot |
| Kernel | Linux 6.18.7 with `board/qemu/x86_64/linux.config` |
| Root filesystem | ext2 rev 1, 60M (`BR2_TARGET_ROOTFS_EXT2_2r1=y`) |
| Device nodes | devtmpfs (`BR2_ROOTFS_DEVICE_CREATION_DYNAMIC_DEVTMPFS=y`) |
| Network | DHCP on `eth0` (`BR2_SYSTEM_DHCP="eth0"`) |
| Root password | empty |

Target packages besides the toolchain, kernel and skeletons: BusyBox,
initscripts, ifupdown-scripts, urandom-scripts.

## Result
- Built: yes. The final, successful run took about 2 h 20 min (18:54 to 21:12 UTC)
  with 2 jobs on WSL2 with 3.5 GB RAM and 8 GB swap. A full build from nothing was
  not timed: packages finished before the kills were reused.
- Sizes: `bzImage` 6,595,584 bytes; `rootfs.ext2` 62,914,560 bytes (fixed 60M);
  `output/target` 5.9 MB. The whole Buildroot tree uses about 15 GB.
- Booted to login: yes, and login succeeded. Reported by the person who ran
  `grounding/setup.sh run`; no boot log was captured.
- What visibly changed: nothing to compare with yet.
- What broke: building with Buildroot's default parallelism (one job per CPU plus
  one, 13 here) and 1 GB swap exhausted memory in `host-gcc-initial`. The kernel logged
  `Out of memory: Killed process ... (genautomata)` in both attempts, and in the second
  WSL then logged `Init has exited. Terminating distribution`. Fixed by limiting jobs in
  `grounding/setup.sh` and raising WSL swap to 8 GB.
- Not checked: networking (the DHCP lease), boot time, running services.

## Worth teaching?
- Block(s) and the options each stands for: none yet. This run proves only the
  unmodified defconfig as a whole; single options need their own experiments.
- Connections, and what the combination provides: none yet.
- Verified combination (the exact set of blocks): none yet. The base config in
  `src/catalog/base.ts` is what was built here.
