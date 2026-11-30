import {
  Background, Controls, ReactFlow, useReactFlow,
  type Connection, type Edge, type NodeTypes, type OnEdgesChange, type OnNodesChange,
} from '@xyflow/react'
import { useCallback, type DragEvent } from 'react'
import { findConnection, pairKey } from '../domain/catalog'
import type { BlockId, Catalog } from '../domain/types'
import { BlockNodeView, type BlockNode } from './BlockNodeView'
import styles from './Canvas.module.css'
import type { Focus } from './DetailsPanel'
import { DRAG_TYPE } from './dragType'

const nodeTypes: NodeTypes = { block: BlockNodeView }

interface Props {
  catalog: Catalog
  nodes: BlockNode[]
  edges: Edge[]
  onNodesChange: OnNodesChange<BlockNode>
  onEdgesChange: OnEdgesChange
  onConnect: (connection: Connection) => void
  onDropBlock: (id: BlockId, position: { x: number; y: number }) => void
  onFocus: (focus: Focus) => void
}

export function Canvas({ catalog, nodes, edges, onNodesChange, onEdgesChange, onConnect, onDropBlock, onFocus }: Props) {
  const { screenToFlowPosition } = useReactFlow()

  const isValidConnection = useCallback(
    ({ source, target }: Edge | Connection) => {
      const pair = [source, target] as const
      return (
        findConnection(catalog, pair) !== undefined &&
        !edges.some((edge) => pairKey([edge.source, edge.target]) === pairKey(pair))
      )
    },
    [catalog, edges],
  )

  const onDrop = (event: DragEvent) => {
    const id = event.dataTransfer.getData(DRAG_TYPE)
    if (!id) return
    event.preventDefault()
    onDropBlock(id, screenToFlowPosition({ x: event.clientX, y: event.clientY }))
  }

  return (
    <main
      className={styles.canvas}
      onDrop={onDrop}
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes(DRAG_TYPE)) event.preventDefault()
      }}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        isValidConnection={isValidConnection}
        onNodeMouseEnter={(_, node) => onFocus({ kind: 'block', id: node.id })}
        onNodeClick={(_, node) => onFocus({ kind: 'block', id: node.id })}
        onEdgeMouseEnter={(_, edge) => onFocus({ kind: 'connection', pair: [edge.source, edge.target] })}
        onEdgeClick={(_, edge) => onFocus({ kind: 'connection', pair: [edge.source, edge.target] })}
        deleteKeyCode={['Delete', 'Backspace']}
      >
        <Background />
        <Controls />
      </ReactFlow>
      {catalog.blocks.length === 0 && (
        <p className={styles.empty}>
          No blocks yet. The block set will come from the grounding phase: Buildroot configs built and booted by hand.
        </p>
      )}
    </main>
  )
}
