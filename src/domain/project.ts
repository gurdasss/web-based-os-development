import { findBlock, findConnection, pairKey } from './catalog'
import type { Arrangement, BlockId, BlockPair, Catalog } from './types'

export const PROJECT_FORMAT = 'os-builder-project'
export const PROJECT_VERSION = 1
export const MAX_PROJECT_BYTES = 1_000_000
export const MAX_NAME_LENGTH = 80
const MAX_ITEMS = 1000

export interface PlacedBlock {
  block: BlockId
  x: number
  y: number
}

/** Saved work. Refers to blocks by id; labels and options always come from the catalog. */
export interface Project {
  format: typeof PROJECT_FORMAT
  version: typeof PROJECT_VERSION
  id: string
  name: string
  buildrootVersion: string
  createdAt: number
  updatedAt: number
  blocks: readonly PlacedBlock[]
  connections: readonly BlockPair[]
}

export type ParseResult = { ok: true; project: Project } | { ok: false; error: string }

export function cleanName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME_LENGTH) || 'Untitled'
}

export function createProject(name: string, buildrootVersion: string, now = Date.now()): Project {
  return {
    format: PROJECT_FORMAT,
    version: PROJECT_VERSION,
    id: newId(),
    name: cleanName(name),
    buildrootVersion,
    createdAt: now,
    updatedAt: now,
    blocks: [],
    connections: [],
  }
}

/** Same contents under a new id, so a copy or import never replaces an existing project. */
export function copyProject(project: Project, name = project.name, now = Date.now()): Project {
  return { ...project, id: newId(), name: cleanName(name), createdAt: now, updatedAt: now }
}

export function arrangementOf(project: Project): Arrangement {
  return { blocks: project.blocks.map(({ block }) => block), connections: project.connections }
}

export function serializeProject(project: Project): string {
  return JSON.stringify(project, null, 2) + '\n'
}

export function projectFilename(name: string): string {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  return `${slug || 'project'}.osbuilder.json`
}

/** Checks the shape of untrusted project JSON. Says nothing about the catalog; see fitToCatalog. */
export function parseProject(text: string): ParseResult {
  if (text.length > MAX_PROJECT_BYTES) return fail('This file is too large to be an OS Builder project.')
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return fail('This file is not valid JSON.')
  }
  if (!isRecord(raw) || raw.format !== PROJECT_FORMAT) return fail('This is not an OS Builder project file.')
  if (raw.version !== PROJECT_VERSION) return fail('This project was made by a different version of OS Builder.')

  const { id, name, buildrootVersion, createdAt, updatedAt, blocks, connections } = raw
  if (
    typeof id !== 'string' || id === '' || typeof name !== 'string' || typeof buildrootVersion !== 'string' ||
    !isTime(createdAt) || !isTime(updatedAt) ||
    !Array.isArray(blocks) || blocks.length > MAX_ITEMS || !blocks.every(isPlacedBlock) ||
    !Array.isArray(connections) || connections.length > MAX_ITEMS || !connections.every(isPair)
  ) {
    return fail('This project file is damaged.')
  }
  if (new Set(blocks.map(({ block }) => block)).size !== blocks.length) {
    return fail('This project file is damaged: it places a block twice.')
  }
  return {
    ok: true,
    project: {
      format: PROJECT_FORMAT,
      version: PROJECT_VERSION,
      id,
      name: cleanName(name),
      buildrootVersion,
      createdAt,
      updatedAt,
      blocks: blocks.map(({ block, x, y }) => ({ block, x, y })),
      connections: connections.map(([a, b]) => [a, b] as const),
    },
  }
}

/** Leaves out whatever the current catalog can't represent, and says what was left out. */
export function fitToCatalog(project: Project, catalog: Catalog): { project: Project; notices: string[] } {
  const notices: string[] = []
  const blocks = project.blocks.filter(({ block }) => {
    const known = findBlock(catalog, block) !== undefined
    if (!known) notices.push(`Left out the block "${block}": it is not in this catalog.`)
    return known
  })
  const placed = new Set(blocks.map(({ block }) => block))
  const seen = new Set<string>()
  const connections = project.connections.filter((pair) => {
    const key = pairKey(pair)
    if (seen.has(key)) return false
    seen.add(key)
    const usable = pair.every((id) => placed.has(id)) && findConnection(catalog, pair) !== undefined
    if (!usable) notices.push(`Left out the connection between "${pair[0]}" and "${pair[1]}".`)
    return usable
  })
  if (project.buildrootVersion !== catalog.base.buildrootVersion) {
    notices.push(
      `Made for Buildroot ${project.buildrootVersion}; exports will now be for ${catalog.base.buildrootVersion}.`,
    )
  }
  return { project: { ...project, buildrootVersion: catalog.base.buildrootVersion, blocks, connections }, notices }
}

function newId(): string {
  // crypto.randomUUID needs a secure context; getRandomValues does not.
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function fail(error: string): ParseResult {
  return { ok: false, error }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isTime(value: unknown): value is number {
  return typeof value === 'number' && Math.abs(value) <= 8.64e15
}

function isPlacedBlock(value: unknown): value is PlacedBlock {
  return isRecord(value) && typeof value.block === 'string' && isCoordinate(value.x) && isCoordinate(value.y)
}

function isCoordinate(value: unknown): value is number {
  return typeof value === 'number' && Math.abs(value) <= 1e6
}

function isPair(value: unknown): value is [string, string] {
  return Array.isArray(value) && value.length === 2 && value.every((id) => typeof id === 'string')
}
