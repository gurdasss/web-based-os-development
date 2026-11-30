# 003: dropbear SSH server

- Date: 2026-11-30
- Buildroot version: 2026.02.3
- Starting point: experiment 001 (ext2), not 002, so that dropbear is the only change
- The one change made: add the `dropbear` package
- Clean rebuild: no; `dropbear` and its dependency `libxcrypt` are added to the 001 tree

## Defconfig difference
One line added to `qemu_x86_64_defconfig` (checked with `make savedefconfig`):

```
BR2_PACKAGE_DROPBEAR=y
```

In the full `.config` Kconfig also turns on `BR2_PACKAGE_LIBXCRYPT` (selected because
the C library is glibc) and the defaults `BR2_PACKAGE_DROPBEAR_CLIENT` and
`BR2_PACKAGE_DROPBEAR_SMALL`.

## Known before building
- The package installs `/etc/init.d/S50dropbear`, which BusyBox init runs at boot,
  after `S40network`.
- It starts dropbear with `-R`: host keys are generated when first needed.
- Root's password is empty in this config, and dropbear is not started with `-B` (allow
  blank passwords), so SSH login as root is expected to be refused until one is set.
  Setting it is done in the guest, to avoid a second config change.
- QEMU's user network does not expose guest ports. `hostfwd_add` in the QEMU monitor
  opens one on 127.0.0.1 only; tested on a discarded snapshot of 002.

## Procedure
Terminal 1:

1. `grounding/setup.sh build 2>&1 | tee grounding/work/003-build.log`
2. Before booting:
   `grounding/work/buildroot-2026.02.3/output/host/sbin/dumpe2fs -h grounding/work/buildroot-2026.02.3/output/images/rootfs.ext2 | tee grounding/work/003-dumpe2fs.txt`
3. `grounding/setup.sh run grounding/experiments/003-dropbear.boot.txt`, log in as `root`, then:

   ```
   ps | grep dropbear
   netstat -ltn
   df -h /
   grep ' / ' /proc/mounts
   ```
4. Press Ctrl-A then C for the QEMU monitor, enter
   `hostfwd_add tcp:127.0.0.1:2222-:22`, then Ctrl-A then C to return.

Terminal 2 (`$SSH` is a shorthand defined here; host keys are not saved):

5. `SSH="ssh -p 2222 -o ConnectTimeout=15 -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null root@127.0.0.1"`
6. Blank password: `$SSH uname -a` and press Enter at each prompt. Expected: refused.
7. In terminal 1 run `passwd` with a throwaway password, then `$SSH uname -a` again.
   Expected: works.
8. In terminal 1 run `ifdown eth0`, then `$SSH uname -a`. Expected: fails. QEMU accepts
   the connection itself, so it may hang until the timeout rather than be refused.
9. In terminal 1 run `ifup eth0`, then `$SSH uname -a`. Expected: works again.
10. In terminal 1 run `poweroff`.

## Result
- Built: yes, about 2 minutes (21:29:53 to 21:31:57 UTC) including downloads. Built:
  `dropbear` 2026.91 and `libxcrypt` 4.5.2. `bzImage` is byte-identical to 001.
- Image before boot: ext2, `clean`, mount count 0, 50,141 free 1 KiB blocks.
- Booted to login: yes, by hand and again in the scripted run below.
- dropbear running and listening: yes, `dropbear -R` on port 22, IPv4 and IPv6, with no
  manual step (both runs). It starts after the network, as `S50dropbear`.
- SSH with blank password: refused, `Permission denied (publickey,password)`.
- SSH with password, network up: works; `uname -a` ran on the guest.
- SSH with network down (`ifdown eth0`): fails, `Connection timed out during banner
  exchange` after the client's 15 second limit. QEMU accepted the connection itself.
- SSH after network restored (`ifup eth0`): works again.
- In the guest `df -h /`: 55.1M total, 6.1M used; `/` is `ext2 rw,relatime`. The total
  for ext4 in 002 was 51.1M, about the journal's 4 MiB.

How the SSH results were obtained: the by-hand SSH step was run inside the guest by
mistake (dropbear's own client, port 2222 not open there, `Connection refused`), so it
shows nothing. A second `setup.sh run` also truncated that recording. The SSH steps were
then run by a script, from the host, on a QEMU snapshot of the by-hand image, with the
same steps and a random throwaway password. Console and results:
`003-dropbear.ssh-test.txt` (password replaced by `<password>`).

- What broke: nothing in the system. Fixed in tooling: `setup.sh run FILE` now refuses to
  overwrite an existing recording.
- Not checked: key-based login, whether host keys survive a reboot, ext4 with dropbear.

## Worth teaching?
Yes: one option, quick to build, and its dependence on the network is easy to see.

- Block(s) and the options each stands for: candidate "dropbear SSH server" =
  `BR2_PACKAGE_DROPBEAR=y` on top of the base. Its text should say that root needs a
  password before password login works. Kconfig adds `libxcrypt` by itself.
- Connections, and what the combination provides: "network + SSH server = remote
  login". Shown at run time: the same server and password work with eth0 up and fail
  with it down. It does not show a network *block*: that needs its own experiment
  changing `BR2_SYSTEM_DHCP`, which is part of the base.
- Verified combination: base + dropbear builds, boots and accepts SSH. Not yet in
  `src/catalog/`. dropbear with ext4 is a separate, unverified set.
