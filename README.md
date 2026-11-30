# OS Builder — Visual, Educational Linux Configuration Tool

## What this is
A web-based, visual tool for learning how a Linux system is composed from
its major subsystems — init system, filesystem, networking, toolchain, etc.
— by dragging and connecting components on a canvas, rather than reading
documentation or editing config files blind.

The core idea: treat OS components as connectable blocks. Hovering over a
block explains what it is and why it exists. Connecting two blocks surfaces
what that combination actually provides. The end result of a session is a
**real, working Buildroot `.config` file** reflecting the user's choices —
downloadable and immediately usable with a real Buildroot checkout to
produce an actual bootable Linux system.

This is a teaching/visualization layer on top of Buildroot, not a
reimplementation of what Buildroot already does well.

## Why Buildroot, not Yocto, not from-scratch
- **Buildroot**: single flat `.config` (Kconfig-based, same system the
  Linux kernel itself uses), one `make` command, output in one directory.
  Its option tree maps cleanly onto "a block is a bounded set of config
  toggles" — a good fit for a visual, teachable interface.
- **Yocto**: more powerful and used in production embedded Linux products,
  but built around layers and BitBake recipes with their own dependency
  graphs — a messier fit for clean drag-and-drop blocks. Worth revisiting
  later if Buildroot's option space turns out to be limiting, not a v1
  concern.
- **From scratch (writing a kernel/OS directly)**: real OS subsystems are
  deeply interdependent in ways that don't reduce to simple block
  connections (shared data structures, calling conventions, timing
  assumptions). Reinventing dependency resolution and build logic that
  Buildroot has spent years hardening isn't worth it for this project's
  actual goal, which is teaching composition and relationships, not
  building a build system.

## What this tool does NOT do (explicit scope boundary)
- **Does not build or boot anything itself.** The tool's output is a config
  file. Actually running `make` and producing a bootable image happens on
  the user's own machine, with their own real Buildroot checkout. This tool
  has no build infrastructure of its own in v1.
- **Does not teach kernel internals.** Selecting "Linux kernel, version X"
  as a block explains what the kernel broadly does and lets the user
  configure it via Buildroot's kernel-config passthrough — it does not
  explain or visualize how the scheduler, VFS, or memory manager are
  implemented internally. That's genuinely out of scope; a textbook
  (Silberschatz, Tanenbaum) or kernel source study covers that layer, not
  this tool.
- **Does not expose Buildroot's full option surface.** Buildroot has
  thousands of config options; v1 deliberately curates a small, meaningful
  subset (chosen empirically — see Grounding Phase below) rather than
  mapping every possible Kconfig option to a visual block.
- **Does not validate or guarantee every possible block combination boots.**
  v1 hard-codes known-good combinations from the grounding phase rather
  than implementing general dependency-resolution logic. An invalid
  combination should be prevented or flagged, not silently allowed to
  produce a broken config — but the validation logic is scoped to the
  curated subset, not general-purpose.
- **Does not support Yocto, FreeBSD, or any non-Buildroot target in v1.**
- **No account system, no cloud save, no multi-user collaboration in v1.**
  Projects are kept in the user's own browser and can be exported to and
  imported from project files.
- **No AI/LLM-driven suggestions or auto-configuration in v1.** The
  educational content (hover explanations, connection popups) is
  authored/curated content, not generated per-session.

## Grounding phase (prerequisite, before UI work starts)
Before designing the visual block set, build and boot 2-3 real Buildroot
configs by hand (starting from `qemu_x86_64_defconfig`), in QEMU, changing
one option at a time (init system, filesystem type, a package) to see what
actually changes and what breaks. This determines which of Buildroot's many
options are the meaningful, teachable ones worth exposing as blocks —
rather than guessing at a component list up front. Status: in progress;
baseline, ext4, dropbear, and dropbear without DHCP each built and booted.

## Planned architecture (v1)
- **Client-side only, no required backend.** The app generates a `.config`
  file in-browser from the user's block arrangement and offers it as a
  direct download. No server-side build or storage needed for v1.
- **Stack**: React + TypeScript + Vite for the app shell; React Flow for
  the draggable node/connection canvas (purpose-built for this exact
  interaction, avoids hand-rolling drag/connection physics). Node.js is
  used only for local dev tooling (running Vite), not as a runtime
  dependency of the shipped app.
- No state-management library beyond React's own `useState`/`useReducer`
  and React Flow's built-in node/edge state — the state surface is modest
  enough not to need one for v1.
- No CSS framework — plain CSS/CSS modules are sufficient for this UI's
  narrow styling needs.

## Core user flow
1. User opens the tool in the OS Garage, which lists their projects, and
   creates, opens or imports one.
2. The canvas shows the base system every project starts from (userland,
   C library, kernel, machine), and what the added blocks change in it.
3. A search window on the canvas (right-click, Space, or the + button) adds
   components (blocks); dragging a wire onto empty canvas lists only what
   can connect. Holding right-click opens a pie menu as a shortcut. Hovering
   shows an explanation of what a block is, why it might be needed, and its
   Buildroot options.
4. Connecting two blocks surfaces an explanation of the resulting
   functionality/combination.
   Connections mean "works with" and have no direction: the tool describes
   what a system contains, not steps that run in order.
5. Selecting a block or a part of the base system shows its settings, such
   as hostname, image size and network interface. Each has limits; changing
   one is allowed but labelled as not booted.
6. A "Build" action validates the current arrangement against the known
   curated set of valid combinations and, if valid, generates a real
   Buildroot `.config` file reflecting those choices.
7. User downloads the `.config` file and a short README explaining how to
   use it with a real Buildroot checkout (import with
   `make defconfig BR2_DEFCONFIG=<file>`, then `make`) to actually produce
   a bootable system.

## Target audience
People curious about how an OS is actually composed who may not have a
C/C++ or kernel background — the tool is meant to make the *shape* of an
OS's subsystems and their relationships legible before (or instead of,
depending on the learner's goals) diving into implementation-level study.

## Status
v0.0.1: working app with a small catalog (DHCP, dropbear, ext4). Grounding
phase (manual Buildroot + QEMU experimentation) in progress: results are
recorded in `grounding/experiments/`; see `grounding/README.md`. Run the app with `npm install` and `npm run dev`.
