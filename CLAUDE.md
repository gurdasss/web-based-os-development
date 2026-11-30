# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

OS Builder: a visual, educational web app where users drag and connect Linux subsystem blocks (init system, filesystem, networking, toolchain, etc.) on a canvas and download a real Buildroot `.config`. It is a teaching layer on top of Buildroot, not a build system. `README.md` is the source of truth for scope and rationale.

## Status

v0.0.1: the app works with a small catalog (DHCP, dropbear, ext4) taken from grounding experiments 001-004.

The README makes a **grounding phase** a prerequisite for catalog content: hand-building and booting Buildroot configs in QEMU (see `grounding/README.md`). Don't invent catalog content; add it only from results recorded in `grounding/experiments/`, and ask if there are none.

## Commands

- `npm run dev`: dev server
- `npm run build`: typecheck + production build
- `npm run lint`, `npm run typecheck`
- `npm test`: all tests once (`npm run test:watch` to watch)
- `npx vitest run src/domain/build.test.ts -t "connection direction"`: one file / one test by name
- `grounding/setup.sh fetch|build|run [FILE]`: pinned Buildroot baseline in `grounding/work/` (gitignored; very long build, so don't run unprompted)

TypeScript is held at 6.0.x because typescript-eslint doesn't support 7 yet.

## Code structure

- `src/domain/`: pure logic, no React. `build.ts` is the only path to an exported config: it matches the arrangement to a combination, checks connections, merges options (`config.ts`) and serializes.
- `src/catalog/`: shipped content. `base.ts` is upstream's `qemu_x86_64_defconfig` minus `BR2_SYSTEM_DHCP`, which is the `dhcp` block; its Buildroot version must match `grounding/setup.sh`.
- `src/domain/project.ts` + `src/storage.ts`: saved projects. `parseProject` checks untrusted JSON; `fitToCatalog` leaves out what the catalog lacks and reports it. `route.ts` is the hash router.
- `src/search/search.ts`: matching and ranking for the search window, and what picking a block does when a wire is being drawn. The search is the main way to add blocks and must scale; the pie is only a shortcut.
- `src/pie/layout.ts`: which direction each block has in the pie menu, and direction picking.
- `src/components/` + `App.tsx`: UI. `App` takes the catalog as a prop so tests can pass `src/test/fixtures.ts` (made-up options; never import it from app code).

Rules spanning several files:

- The exported file is in defconfig form (chosen options only); the user's Buildroot expands it with `make defconfig BR2_DEFCONFIG=...`.
- Valid means: blocks exactly equal a combination, its required connections are drawn, any extra connections are described in the catalog, and settings are within limits. Connections are undirected (`pairKey`).
- A combination is listed only if that exact set of blocks was booted, with `evidence` naming the experiment; `catalog.test.ts` checks the exports.
- The base system drawn behind the blocks (`BaseSystem.tsx`) is `base.layers`: display only, never exported, and taken from experiment results. A block that alters a part says so in `changes`. It is drawn in React Flow's viewport portal, not as a node, so it never enters the arrangement.
- Settings (`src/catalog/settings.ts`, logic in `src/domain/settings.ts`) belong to a base part or a block. Defaults are the booted values and only changed ones are stored and exported. Buildroot pastes some into shell commands and projects can be imported from strangers, so text patterns must admit only plain characters; `build()` enforces them, not just the form.
- Details follow the selection; hovering only previews. A focused settings field must not be replaced by a hover.
- Wires are undirected in the UI too: identical handles on every side (`ConnectionMode.Loose`), and `LinkEdge` picks the sides.
- Blocks may override the base; two blocks disagreeing on an option is an error, never last-wins.
- A React Flow node's id is its block id, so a block can be placed only once.
- Build results are tied to the arrangement and settings they came from and disappear when it changes.
- Pie directions are muscle memory: never move an existing category's slot, and keep placed blocks in their slot (disabled).
- Right click (search) and hold/flick (pie) are told apart with pointer events, not `contextmenu`, which Windows fires on release.
- Opening a project must not save it: content the catalog lacks stays in storage until the user edits.
- React Flow is v13 (no `colorMode`): change handlers receive a changeset object, not v12's array.

## Architecture (v1)

- **Stack**: React + TypeScript + Vite, with React Flow for the node/connection canvas. Node.js is dev tooling only.
- **Client-side only**: no backend. The `.config` is generated in-browser and downloaded along with a short README on using it with a real Buildroot checkout. The app never builds or boots anything itself.
- **State**: `useState`/`useReducer` plus React Flow's node/edge state. No state-management library.
- **Styling**: plain CSS / CSS modules. No CSS framework. Dark theme only; colors are variables in `src/index.css`.

Flow: OS Garage (projects) → editor → search window (or pie shortcut) adds blocks to the canvas (hover explains a block) → connections (explain what the combination provides) → "Build" validates the arrangement → `.config` download.

## Scope constraints

- A block is a bounded set of Buildroot config toggles. Output must be a working Buildroot `.config`.
- Expose a small curated subset of options, not Buildroot's full option surface.
- Validate against hard-coded known-good combinations; don't build general Kconfig dependency resolution. Invalid combinations must be prevented or flagged, never silently exported.
- Hover and connection explanations are authored, curated content; no LLM-driven suggestions or per-session generation.
- The kernel is a block configured through Buildroot's kernel-config passthrough; explaining kernel internals (scheduler, VFS, memory manager) is out of scope.
- No Yocto, FreeBSD, or other non-Buildroot targets; no accounts, cloud save, or collaboration (projects live in localStorage and exported files).
