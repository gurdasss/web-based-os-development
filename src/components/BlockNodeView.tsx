import { Handle, Position, type Node, type NodeProps } from '@xyflow/react'
import styles from './BlockNodeView.module.css'
import { CategoryIcon } from './Icon'

export type BlockNode = Node<{ label: string; category: string }, 'block'>

// All alike, on every side: wires mean "works with" and have no direction.
const SIDES = [Position.Top, Position.Right, Position.Bottom, Position.Left]

export function BlockNodeView({ data, selected }: NodeProps<BlockNode>) {
  return (
    <div className={selected ? `${styles.block} ${styles.selected}` : styles.block}>
      {SIDES.map((side) => <Handle key={side} id={side} type="source" position={side} />)}
      <CategoryIcon category={data.category} />
      <span>
        <span className={styles.category}>{data.category}</span>
        <strong>{data.label}</strong>
      </span>
    </div>
  )
}
