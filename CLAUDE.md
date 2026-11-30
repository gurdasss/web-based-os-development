# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

OS Builder: a visual, educational web app where users choose the parts of a Linux system (init system, filesystem, networking, etc.) and add components on a canvas and download a real Buildroot `.config`. It is a teaching layer on top of Buildroot, not a build system. `README.md` is the source of truth for scope and rationale.

## Status

v0.0.1: the app works with a small catalog (ext2/ext4, DHCP, dropbear) taken from grounding experiments 001-004.

The README makes a **grounding phase** a prerequisite for catalog content: hand-building and booting Buildroot configs in QEMU (see `grounding/README.md`). Don't invent catalog content; add it only from results recorded in `grounding/experiments/`, and ask if there are none.

## Commands

- `npm run dev`: dev server
- `npm run build`: typecheck + production build
- `npm run lint`, `npm run typecheck`
- `npm test`: all tests once (`npm run test:watch` to watch)
- `npx vitest run src/domain/build.test.ts -t "what a block needs"`: one file / one test by name
- `grounding/setup.sh fetch|build|run [FILE]`: pinned Buildroot baseline in `grounding/work/` (gitignored; very long build, so don't run unprompted)

TypeScript is held at 6.0.x because typescript-eslint doesn't support 7 yet.

## Code structure

- `src/domain/`: pure logic, no React. `build.ts` is the only path to an exported config: it matches the design to a tested combination, checks links and settings, merges options (`config.ts`) and serializes.
- `src/catalog/`: shipped content. `base.ts` is upstream's `qemu_x86_64_defconfig` minus `BR2_SYSTEM_DHCP`, which is the Network part's `dhcp` choice; its Buildroot version must match `grounding/setup.sh`.
- `src/domain/project.ts` + `src/storage.ts`: saved projects. `parseProject` checks untrusted JSON; `fitToCatalog` leaves out what the catalog lacks and reports it. `route.ts` is the hash router.
- `src/search/search.ts`: what the search window finds (blocks, part choices, parts) and how it ranks them. Search is the only way to add blocks.
- `src/components/` + `App.tsx`: UI. `App` takes the catalog as a prop so tests can pass `src/test/fixtures.ts` (made-up options; never import it from app code).

Rules spanning several files:

- **Parts are choices, blocks are additions.** A *part* is something every system has: the user picks which kind (Kconfig `choice` or a system string). A *block* is something the base lacks (usually a package). Everything lives in one place only; never model one thing as both. All types are in `src/domain/types.ts`.
- A *link* says a block only does its job with a part set a certain way. Links are drawn and checked automatically; users don't draw wires, and links have no direction or effect on options.
- Say "tested" for what has been built and booted (not valid, verified or known-good), "config" for the Buildroot file and "project file" for saved projects.
- The exported file is in defconfig form (chosen options only); the user's Buildroot expands it with `make defconfig BR2_DEFCONFIG=...`.
- Tested means: part choices and blocks exactly equal a combination, its links are met, and settings are within limits. New projects start at every part's first choice, which is a tested system. A combination is listed only if exactly that system was booted, with `evidence` naming the experiment; `catalog.test.ts` checks the exports.
- A choice or block may override the base; two of them disagreeing on an option is an error, never last-wins.
- Settings (`src/catalog/settings.ts`, logic in `src/domain/settings.ts`) belong to a part, one choice of a part, or a block. Defaults are the booted values and only changed ones are stored and exported. Buildroot pastes some into shell commands and projects can be imported from strangers, so text patterns must admit only plain characters; `build()` enforces them, not just the form.
- Project files are versioned; `parseProject` converts older ones. Opening a project must not save it: content the catalog lacks stays in storage until the user edits.
- `Editor` holds the one selection (block, part or link); React Flow's own selection is off. Details follow the selection, hovering only previews, and a focused text field must not be replaced by a hover.
- A React Flow node's id is its block id, so a block can be placed only once. The base system and links are drawn in React Flow's viewport portal, not as nodes; `baseLayout.ts` positions them.
- The build result is computed live from the design; nothing caches it.
- React Flow is v13 (no `colorMode`): change handlers receive a changeset object, not v12's array.

## Architecture (v1)

- **Stack**: React + TypeScript + Vite, with React Flow for the node/connection canvas. Node.js is dev tooling only.
- **Client-side only**: no backend. The `.config` is generated in-browser and downloaded along with a short README on using it with a real Buildroot checkout. The app never builds or boots anything itself.
- **State**: `useState`/`useReducer` plus React Flow's node/edge state. No state-management library.
- **Styling**: plain CSS / CSS modules. No CSS framework. Dark theme only; colors are variables in `src/index.css`.

Flow: OS Garage (projects) → editor → choose how the base system's parts are, and add blocks from the search window (hover explains everything) → links show what a block relies on → live status and "Build" → config download.

## Scope constraints

- A block is a bounded set of Buildroot config toggles. Output must be a working Buildroot `.config`.
- Expose a small curated subset of options, not Buildroot's full option surface.
- Validate against hard-coded known-good combinations; don't build general Kconfig dependency resolution. Invalid combinations must be prevented or flagged, never silently exported.
- Hover and link explanations are authored, curated content; no LLM-driven suggestions or per-session generation.
- The kernel is a block configured through Buildroot's kernel-config passthrough; explaining kernel internals (scheduler, VFS, memory manager) is out of scope.
- No Yocto, FreeBSD, or other non-Buildroot targets; no accounts, cloud save, or collaboration (projects live in localStorage and exported files).
