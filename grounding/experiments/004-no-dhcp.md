# 004: dropbear without DHCP

- Date: 2026-11-30
- Buildroot version: 2026.02.3
- Starting point: experiment 003 (ext2 + dropbear)
- The one change made: `BR2_SYSTEM_DHCP` from `"eth0"` to `""`
- Clean rebuild: no; only `ifupdown-scripts` is rebuilt (see "Known before building")

## Defconfig difference
Against 003, the full `.config` differs only in `BR2_SYSTEM_DHCP=""` (plus the version
comment). Because `""` is the Kconfig default, `make savedefconfig` drops the line, so
against `qemu_x86_64_defconfig` the difference is:

```
-BR2_SYSTEM_DHCP="eth0"
+BR2_PACKAGE_DROPBEAR=y
```

## Known before building
- In this setup only `package/ifupdown-scripts` uses the option, to write the `eth0`
  section of `/etc/network/interfaces` when that package is installed.
- Buildroot does not reinstall a package because an option changed, so a plain rebuild
  would keep DHCP and give a false result. `make ifupdown-scripts-dirclean` was run
  during setup so the next build regenerates the file.
- The network driver, `S40network` and dropbear are all still present; only the request
  for an address is removed.

## Procedure
Window 1 is an Ubuntu window that becomes the guest. Window 2 is a second, separate
Ubuntu window, whose prompt must end in `$`. A `#` prompt is the guest.

1. Window 1: `grounding/setup.sh build 2>&1 | tee grounding/work/004-build.log`
2. Window 1, must show only `lo`, no `eth0`:
   `cat grounding/work/buildroot-2026.02.3/output/target/etc/network/interfaces`
   If `eth0` is still there, stop.
3. Window 1: `grounding/setup.sh run grounding/experiments/004-no-dhcp.boot.txt`, log in
   as `root`, then:

   ```
   cat /etc/network/interfaces
   ip addr show eth0
   ps | grep dropbear
   netstat -ltn
   passwd
   ```
4. Window 1: Ctrl-A then C, `hostfwd_add tcp:127.0.0.1:2222-:22`, Ctrl-A then C.
5. Window 2 (leave window 1 running):
   `SSH="ssh -p 2222 -o ConnectTimeout=15 -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null root@127.0.0.1"`
   then `$SSH uname -a`. Expected: fails.
6. Control, window 1: `ifconfig eth0 10.0.2.15 netmask 255.255.255.0 up`
7. Window 2: `$SSH uname -a`. Expected: works, showing that only the address was missing.
8. Window 1: `poweroff`

## Result
- Built: yes, image created 21:41:33 UTC. Only `ifupdown-scripts` was rebuilt.
  `bzImage` is byte-identical to 001; the `.config` differs from 003 only in
  `BR2_SYSTEM_DHCP` (and the version comment).
- `/etc/network/interfaces`: only `lo`, in the target tree and in the guest.
- Booted to login: yes; console recording in `004-no-dhcp.boot.txt`. Boot shows no
  udhcpc, and `Starting network: OK` for `lo` only.
- eth0 address after boot: none. The interface exists but is not up
  (`<BROADCAST,MULTICAST>`), so the driver is present and simply not configured.
- dropbear running and listening: yes, on port 22, the same as in 003.
- SSH after boot: fails, `Connection timed out during banner exchange` (from the host).
- SSH after setting an address by hand
  (`ifconfig eth0 10.0.2.15 netmask 255.255.255.0 up`): the server answers. The host
  received its ED25519 host key and was asked for root's password.
- **Login itself was not completed.** Root's password was never set: `passwd` was
  interrupted by kernel messages and monitor keystrokes and ended with `Bad password:
  too short` and `password for root is unchanged`. Logging in is shown by 003, with the
  same dropbear build and network on.
- What broke: nothing in the system.
- Not checked: whether DHCP on another interface behaves the same.

## Worth teaching?
Yes. Without DHCP the server is running and listening, yet unreachable: installing a
service does not make it reachable.

- Block(s) and the options each stands for: candidate "DHCP on eth0" =
  `BR2_SYSTEM_DHCP="eth0"`. For it to be a block it must leave `src/catalog/base.ts`,
  so the base would then no longer equal the stock defconfig.
- Connections, and what the combination provides: "DHCP + SSH server = reachable for
  remote login". With DHCP (003) SSH works; without it (004) it fails, and supplying only
  an address by hand makes the server answer.
- Verified combination: base + DHCP + dropbear accepts SSH (003). Dropbear without DHCP boots
  but cannot be reached. Without both was not tried. Not yet in
  `src/catalog/`.
