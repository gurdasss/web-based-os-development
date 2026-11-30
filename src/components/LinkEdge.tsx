import { BaseEdge, getBezierPath, Position, useInternalNode, type EdgeProps, type InternalNode } from '@xyflow/react'

interface End {
  x: number
  y: number
  side: Position
}

const centre = (node: InternalNode) => ({
  x: node.internals.positionAbsolute.x + (node.measured.width ?? 0) / 2,
  y: node.internals.positionAbsolute.y + (node.measured.height ?? 0) / 2,
})

/** The middle of whichever side of `node` faces `other`. */
function endTowards(node: InternalNode, other: InternalNode): End {
  const { x, y } = centre(node)
  const width = node.measured.width ?? 0
  const height = node.measured.height ?? 0
  const dx = centre(other).x - x
  const dy = centre(other).y - y
  // Compare in units of the block's own shape: blocks are much wider than tall.
  if (Math.abs(dx) * height > Math.abs(dy) * width) {
    return dx > 0 ? { x: x + width / 2, y, side: Position.Right } : { x: x - width / 2, y, side: Position.Left }
  }
  return dy > 0 ? { x, y: y + height / 2, side: Position.Bottom } : { x, y: y - height / 2, side: Position.Top }
}

/** A wire without direction: it joins the sides that face each other, whichever end was drawn first. */
export function LinkEdge({ id, source, target, label, style, interactionWidth }: EdgeProps) {
  const a = useInternalNode(source)
  const b = useInternalNode(target)
  if (!a || !b) return null
  const from = endTowards(a, b)
  const to = endTowards(b, a)
  const [path, labelX, labelY] = getBezierPath({
    sourceX: from.x, sourceY: from.y, sourcePosition: from.side,
    targetX: to.x, targetY: to.y, targetPosition: to.side,
  })
  return (
    <BaseEdge
      id={id} path={path} style={style} interactionWidth={interactionWidth}
      label={label} labelX={labelX} labelY={labelY} labelBgPadding={[6, 3]} labelBgBorderRadius={4}
    />
  )
}
