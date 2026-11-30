import { allParts, defaultChoices, findBlock, findChoice, findPart } from './catalog'
import type { BlockId, Catalog, ChoiceId, Design, PartId, SettingValues } from './types'

export const PROJECT_FORMAT = 'os-builder-project'
/** 2 added settings; 3 turned some blocks into part choices and made links automatic. Older files are still read. */
export const PROJECT_VERSION = 3
export const MAX_PROJECT_BYTES = 1_000_000
export const MAX_NAME_LENGTH = 80
const MAX_ITEMS = 1000
const MAX_TEXT_LENGTH = 200

export interface PlacedBlock {
  block: BlockId
  x: number
  y: number
}

/** Saved work. Refers to blocks and choices by id; labels and options always come from the catalog. */
export interface Project {
  format: typeof PROJECT_FORMAT
  version: typeof PROJECT_VERSION
  id: string
  name: string
  buildrootVersion: string
  createdAt: number
  updatedAt: number
  blocks: readonly PlacedBlock[]
  choices: Readonly<Record<PartId, ChoiceId>>
  settings: SettingValues
}

export type ParseResult = { ok: true; project: Project } | { ok: false; error: string }

export function cleanName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME_LENGTH) || 'Untitled'
}

export function createProject(name: string, catalog: Catalog, now = Date.now()): Project {
  return {
    format: PROJECT_FORMAT,
    version: PROJECT_VERSION,
    id: newId(),
    name: cleanName(name),
    buildrootVersion: catalog.base.buildrootVersion,
    createdAt: now,
    updatedAt: now,
    blocks: [],
    choices: defaultChoices(catalog),
    settings: {},
  }
}

/** Same contents under a new id, so a copy or import never replaces an existing project. */
export function copyProject(project: Project, name = project.name, now = Date.now()): Project {
  return { ...project, id: newId(), name: cleanName(name), createdAt: now, updatedAt: now }
}

export function designOf({ blocks, choices, settings }: Project): Design {
  return { blocks: blocks.map(({ block }) => block), choices, settings }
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
  if (raw.version !== 1 && raw.version !== 2 && raw.version !== PROJECT_VERSION) {
    return fail('This project was made by a different version of OS Builder.')
  }

  const { id, name, buildrootVersion, createdAt, updatedAt, blocks } = raw
  const settings = raw.version === 1 ? {} : raw.settings
  const choices = raw.version === PROJECT_VERSION ? raw.choices : {}
  if (
    typeof id !== 'string' || id === '' || typeof name !== 'string' || typeof buildrootVersion !== 'string' ||
    !isTime(createdAt) || !isTime(updatedAt) ||
    !Array.isArray(blocks) || blocks.length > MAX_ITEMS || !blocks.every(isPlacedBlock) ||
    !isTextRecord(choices) || !isTextRecord(settings)
  ) {
    return fail('This project file is damaged.')
  }
  if (new Set(blocks.map(({ block }) => block)).size !== blocks.length) {
    return fail('This project file is damaged: it places a block twice.')
  }
  const project: Project = {
    format: PROJECT_FORMAT,
    version: PROJECT_VERSION,
    id,
    name: cleanName(name),
    buildrootVersion,
    createdAt,
    updatedAt,
    blocks: blocks.map(({ block, x, y }) => ({ block, x, y })),
    choices: { ...choices },
    settings: { ...settings },
  }
  return { ok: true, project: raw.version === PROJECT_VERSION ? project : blocksToChoices(project) }
}

/** Up to version 2, DHCP and ext4 were blocks; without them a system had no address, and ext2. */
function blocksToChoices(project: Project): Project {
  const had = (id: BlockId) => project.blocks.some(({ block }) => block === id)
  return {
    ...project,
    blocks: project.blocks.filter(({ block }) => block !== 'dhcp' && block !== 'ext4'),
    choices: { network: had('dhcp') ? 'dhcp' : 'none', rootfs: had('ext4') ? 'ext4' : 'ext2' },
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
  for (const [part, choice] of Object.entries(project.choices)) {
    if (findChoice(findPart(catalog, part), choice)) continue
    notices.push(`Left out the choice "${choice}" for "${part}": it is not in this catalog.`)
  }
  const choices = Object.fromEntries(
    allParts(catalog).flatMap((part) => {
      const choice = (Object.hasOwn(project.choices, part.id) && findChoice(part, project.choices[part.id])) || part.choices?.[0]
      return choice ? [[part.id, choice.id]] : []
    }),
  )
  const settings = Object.fromEntries(
    Object.entries(project.settings).filter(([id]) => {
      const known = catalog.settings.some((setting) => setting.id === id)
      if (!known) notices.push(`Left out the setting "${id}": it is not in this catalog.`)
      return known
    }),
  )
  if (project.buildrootVersion !== catalog.base.buildrootVersion) {
    notices.push(
      `Made for Buildroot ${project.buildrootVersion}; exports will now be for ${catalog.base.buildrootVersion}.`,
    )
  }
  return { project: { ...project, buildrootVersion: catalog.base.buildrootVersion, blocks, choices, settings }, notices }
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

function isTextRecord(value: unknown): value is Record<string, string> {
  if (!isRecord(value)) return false
  const entries = Object.values(value)
  return entries.length <= MAX_ITEMS && entries.every((entry) => typeof entry === 'string' && entry.length <= MAX_TEXT_LENGTH)
}

function isCoordinate(value: unknown): value is number {
  return typeof value === 'number' && Math.abs(value) <= 1e6
}
