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
const ROW = 66
const PART_HEIGHT = 54
/** Room left of the parts for a layer's name. */
export const LABEL_WIDTH = 98
const EDGE = 12
const GAP = 10

/**
 * Where the base system is drawn. Its region is always around every block, since
 * whatever is on the canvas is part of the system, and the layers of parts sit
 * below the lowest block. `parts[layer][index]` are in canvas coordinates.
 */
export function baseLayout(blocks: readonly Rect[], partsPerLayer: readonly number[]): { region: Rect; foundation: number; parts: Rect[][] } {
  const left = Math.min(AREA.x, ...blocks.map((block) => block.x - PADDING))
  const top = Math.min(AREA.y, ...blocks.map((block) => block.y - PADDING - HEADER))
  const right = Math.max(AREA.x + AREA.width, ...blocks.map((block) => block.x + block.width + PADDING))
  const foundation = Math.max(AREA.y + AREA.height, ...blocks.map((block) => block.y + block.height + PADDING))
  const start = left + LABEL_WIDTH + EDGE
  return {
    region: { x: left, y: top, width: right - left, height: foundation - top + partsPerLayer.length * ROW + PADDING / 2 },
    foundation,
    parts: partsPerLayer.map((count, layer) => {
      const width = (right - EDGE - start - GAP * (count - 1)) / count
      return Array.from({ length: count }, (_, index) => ({
        x: start + index * (width + GAP), y: foundation + EDGE + layer * ROW, width, height: PART_HEIGHT,
      }))
    }),
  }
}
