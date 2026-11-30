import { findBlock } from '../domain/catalog'
import type { Project } from '../domain/project'
import type { Catalog } from '../domain/types'

const WIDTH = 320
const HEIGHT = 130
const NODE_WIDTH = 108
const NODE_HEIGHT = 30

/** A small drawing of the project's canvas. */
export function ProjectPreview({ project, catalog }: { project: Project; catalog: Catalog }) {
  const xs = project.blocks.map(({ x }) => x)
  const ys = project.blocks.map(({ y }) => y)
  const left = Math.min(...xs)
  const top = Math.min(...ys)
  const spanX = Math.max(...xs) - left
  const spanY = Math.max(...ys) - top
  const scaleX = spanX > 0 ? Math.min(0.5, (WIDTH - NODE_WIDTH - 32) / spanX) : 0
  const scaleY = spanY > 0 ? Math.min(0.5, (HEIGHT - NODE_HEIGHT - 32) / spanY) : 0
  const points = new Map(
    project.blocks.map(({ block, x, y }) => [
      block,
      { x: WIDTH / 2 + (x - left - spanX / 2) * scaleX, y: HEIGHT / 2 + (y - top - spanY / 2) * scaleY },
    ]),
  )
  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} width="100%" style={{ display: 'block' }} aria-hidden="true">
      {project.connections.map(([a, b]) => {
        const from = points.get(a)
        const to = points.get(b)
        return from && to && <line key={`${a} ${b}`} x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="var(--border-strong)" strokeWidth="1.5" />
      })}
      {[...points].map(([id, { x, y }]) => {
        const label = findBlock(catalog, id)?.label ?? id
        return (
          <g key={id} transform={`translate(${x - NODE_WIDTH / 2} ${y - NODE_HEIGHT / 2})`}>
            <rect width={NODE_WIDTH} height={NODE_HEIGHT} rx="5" fill="var(--raised)" stroke="var(--border-strong)" />
            <text x={NODE_WIDTH / 2} y={NODE_HEIGHT / 2 + 3} textAnchor="middle" fontSize="9" fill="var(--text)">
              {label.length > 19 ? `${label.slice(0, 18)}…` : label}
            </text>
          </g>
        )
      })}
      {points.size === 0 && (
        <text x={WIDTH / 2} y={HEIGHT / 2 + 4} textAnchor="middle" fontSize="11" fill="var(--muted)">Empty canvas</text>
      )}
    </svg>
  )
}
