# Grounding phase

Build and boot real Buildroot configs by hand to find out which options are worth
exposing as blocks. `src/catalog/` only contains what results here support.

1. `grounding/setup.sh build` builds the unmodified `qemu_x86_64_defconfig` baseline
   in `grounding/work/` (gitignored). Boot it with `grounding/setup.sh run [FILE]` (FILE records the console); QEMU is
   built by Buildroot itself.
2. Copy `experiments/TEMPLATE.md` to `experiments/NNN-name.md` and record the baseline.
3. Change **one** option (init system, filesystem type, a package) with
   `make menuconfig` in the Buildroot tree, rebuild, boot, and record it.
   When switching init system, C library or toolchain, run `make clean` first:
   Buildroot does not rebuild everything on such changes.
4. For each result worth teaching, add to `src/catalog/`: a block if it is something
   the base lacks, or a choice of a base part if it is another kind of something every
   system has; links it relies on; and a combination with `evidence` pointing at the
   experiment file.
