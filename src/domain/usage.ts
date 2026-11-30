import type { BaseConfig } from './types'

export const CONFIG_FILENAME = 'os-builder.config'
export const USAGE_FILENAME = 'README.md'

/** The short README downloaded next to the config. */
export function usageReadme({ buildrootVersion, defconfigName }: BaseConfig): string {
  const tree = `buildroot-${buildrootVersion}`
  return `# Using your OS Builder config

\`${CONFIG_FILENAME}\` is made for Buildroot ${buildrootVersion} (based on \`${defconfigName}\`).
It refers to files inside that Buildroot release, so use exactly that version.
It lists only the options that were chosen; Buildroot fills in the defaults.

1. Download and unpack https://buildroot.org/downloads/${tree}.tar.xz
2. Import the config, then build (the first build can take a long time):

   \`\`\`sh
   cd ${tree}
   make defconfig BR2_DEFCONFIG=/path/to/${CONFIG_FILENAME}
   make menuconfig   # optional: look around
   make
   \`\`\`

   This writes the full \`.config\`. The results are placed in \`output/images/\`.
3. See \`board/qemu/x86_64/readme.txt\` in the Buildroot tree for the command that boots it in QEMU.

If you reuse a Buildroot tree that was already built with another config, run \`make clean\` first:
Buildroot does not rebuild everything that a changed option affects.

On WSL, Buildroot rejects a \`PATH\` containing spaces (Windows directories). Remove those entries first:

\`\`\`sh
export PATH="$(printf '%s' "$PATH" | tr ':' '\\n' | grep -v '^/mnt/' | paste -sd: -)"
\`\`\`
`
}
