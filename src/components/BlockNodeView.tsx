import { Handle, Position, type Node, type NodeProps } from '@xyflow/react'
import styles from './BlockNodeView.module.css'

export type BlockNode = Node<{ label: string; category: string }, 'block'>

export function BlockNodeView({ data, selected }: NodeProps<BlockNode>) {
  return (
    <div className={selected ? `${styles.block} ${styles.selected}` : styles.block}>
      <Handle type="target" position={Position.Left} />
      <span className={styles.category}>{data.category}</span>
      <strong>{data.label}</strong>
      <Handle type="source" position={Position.Right} />
    </div>
  )
}
