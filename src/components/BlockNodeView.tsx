import { Handle, Position, type Node, type NodeProps } from '@xyflow/react'
import styles from './BlockNodeView.module.css'
import { CategoryIcon } from './Icon'

export type BlockNode = Node<{ label: string; category: string }, 'block'>

export function BlockNodeView({ data, selected }: NodeProps<BlockNode>) {
  return (
    <div className={selected ? `${styles.block} ${styles.selected}` : styles.block}>
      <Handle type="target" position={Position.Left} />
      <CategoryIcon category={data.category} />
      <span>
        <span className={styles.category}>{data.category}</span>
        <strong>{data.label}</strong>
      </span>
      <Handle type="source" position={Position.Right} />
    </div>
  )
}
