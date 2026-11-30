export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

/** Room for blocks above the foundation when nothing is placed, in canvas units. */
const AREA: Rect = { x: 0, y: 0, width: 1080, height: 360 }
const PADDING = 40
export const HEADER = 64
export const ROW = 66

/**
 * The base system's region: always around every block, since whatever is on the
 * canvas is part of the system. The foundation sits below the lowest block.
 */
export function baseRegion(blocks: readonly Rect[], layers: number): { region: Rect; foundationTop: number } {
  const left = Math.min(AREA.x, ...blocks.map((block) => block.x - PADDING))
  const top = Math.min(AREA.y, ...blocks.map((block) => block.y - PADDING - HEADER))
  const right = Math.max(AREA.x + AREA.width, ...blocks.map((block) => block.x + block.width + PADDING))
  const bottom = Math.max(AREA.y + AREA.height, ...blocks.map((block) => block.y + block.height + PADDING))
  return {
    region: { x: left, y: top, width: right - left, height: bottom - top + layers * ROW + PADDING / 2 },
    foundationTop: bottom - top,
  }
}
