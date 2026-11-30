#!/usr/bin/env bash
# Fetches the pinned Buildroot release and builds qemu_x86_64_defconfig as the
# grounding baseline. Expect a long first build and many GB of disk.
#
#   grounding/setup.sh fetch    download, verify and unpack only
#   grounding/setup.sh build    also configure (if needed) and build
#   grounding/setup.sh run      boot the result in QEMU (Ctrl-A X quits)
#   grounding/setup.sh run FILE same, recording the console session to FILE
set -euo pipefail

VERSION=2026.02.3 # keep in sync with src/catalog/base.ts
# From buildroot-$VERSION.tar.xz.sign; that file's GPG signature was not checked.
SHA256=5a59e7501b0b4ec52c41f4bfa79412320e0b37eae5f719605a258e8d0c6fc7fb

WORK="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/work"
ARCHIVE="$WORK/buildroot-$VERSION.tar.xz"
TREE="$WORK/buildroot-$VERSION"

strip_windows_path() { printf '%s' "$1" | tr ':' '\n' | grep -v '^/mnt/' | paste -sd: -; }

# Buildroot defaults to one job per CPU, which can exhaust WSL's memory while
# compiling GCC and take the whole distribution down. Allow ~1.5 GB per job.
default_jobs() {
  awk -v cpus="$(nproc)" '/^MemTotal:/ {
    n = int($2 / 1572864); if (n < 1) n = 1; if (n > cpus) n = cpus; print n
  }' /proc/meminfo
}

fetch() {
  mkdir -p "$WORK"
  if [[ ! -f $ARCHIVE ]]; then
    wget -O "$ARCHIVE.part" "https://buildroot.org/downloads/buildroot-$VERSION.tar.xz"
    mv "$ARCHIVE.part" "$ARCHIVE"
  fi
  echo "$SHA256  $ARCHIVE" | sha256sum --check
  if [[ ! -d $TREE ]]; then
    rm -rf "$TREE.part" && mkdir "$TREE.part"
    tar -xf "$ARCHIVE" -C "$TREE.part" --strip-components=1
    mv "$TREE.part" "$TREE"
  fi
}

check_host() {
  local missing=() tool
  for tool in which sed make ld diff gcc g++ bash patch gzip bzip2 perl tar cpio unzip rsync /usr/bin/file bc find awk wget; do
    command -v "$tool" >/dev/null || missing+=("$tool")
  done
  if ((${#missing[@]})); then
    echo "Missing host tools: ${missing[*]}" >&2
    exit 1
  fi
}

case "${1:-}" in
  fetch) fetch ;;
  build)
    # Buildroot rejects a PATH containing spaces, which WSL inherits from Windows.
    PATH="$(strip_windows_path "$PATH")"
    export PATH
    check_host
    fetch
    # Keep an existing .config so experiment changes survive a rebuild.
    [[ -f $TREE/.config ]] || make -C "$TREE" qemu_x86_64_defconfig
    jobs="${JOBS:-$(default_jobs)}"
    echo "Building with $jobs parallel job(s); set JOBS=n to change."
    make -C "$TREE" BR2_JLEVEL="$jobs"
    ;;
  run)
    qemu="$TREE/output/images/start-qemu.sh"
    if [[ -n ${2:-} ]]; then
      # A second run would truncate the recording before QEMU refuses the locked image.
      [[ ! -e $2 ]] || { echo "$2 already exists; not overwriting it." >&2; exit 1; }
      exec script -q -c "'$qemu' --serial-only" "$2"
    fi
    exec "$qemu" --serial-only
    ;;
  *) echo "usage: $0 fetch|build|run [FILE]" >&2; exit 2 ;;
esac
