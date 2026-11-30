import { addEdge, ReactFlowProvider, useEdgesState, useNodesState, type Connection, type Edge } from '@xyflow/react'
import { useCallback, useState } from 'react'
import styles from './App.module.css'
import { BuildPanel } from './components/BuildPanel'
import { Canvas } from './components/Canvas'
import type { BlockNode } from './components/BlockNodeView'
import { DetailsPanel, type Focus } from './components/DetailsPanel'
import { Palette } from './components/Palette'
import { build, type BuildResult } from './domain/build'
import { findBlock, findConnection } from './domain/catalog'
import type { Arrangement, BlockId, Catalog } from './domain/types'

export function App({ catalog }: { catalog: Catalog }) {
  // A node's id is its block id, so each block is on the canvas at most once.
  const [nodes, setNodes, onNodesChange] = useNodesState<BlockNode>([])
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([])
  const [focus, setFocus] = useState<Focus | null>(null)
  const [built, setBuilt] = useState<{ key: string; result: BuildResult } | null>(null)

  const arrangement: Arrangement = {
    blocks: nodes.map((node) => node.id),
    connections: edges.map((edge) => [edge.source, edge.target] as const),
  }
  // A build result only counts for the exact arrangement it was made from.
  const key = JSON.stringify(arrangement)
  const result = built?.key === key ? built.result : null

  const addBlock = useCallback(
    (id: BlockId, position?: { x: number; y: number }) => {
      const block = findBlock(catalog, id)
      if (!block) return
      setNodes((current) =>
        current.some((node) => node.id === id)
          ? current
          : [
              ...current,
              {
                id,
                type: 'block' as const,
                position: position ?? { x: 60 + (current.length % 4) * 220, y: 60 + Math.floor(current.length / 4) * 140 },
                data: { label: block.label, category: block.category },
              },
            ],
      )
      setFocus({ kind: 'block', id })
    },
    [catalog, setNodes],
  )

  const connect = useCallback(
    (connection: Connection) => {
      const pair = [connection.source, connection.target] as const
      const definition = findConnection(catalog, pair)
      if (!definition) return
      setEdges((current) => addEdge({ ...connection, label: definition.title }, current))
      setFocus({ kind: 'connection', pair })
    },
    [catalog, setEdges],
  )

  return (
    <ReactFlowProvider>
      <div className={styles.app}>
        <header className={styles.header}>
          <h1>OS Builder</h1>
          <span>Buildroot {catalog.base.buildrootVersion}</span>
        </header>
        <aside className={styles.side} aria-label="Palette">
          <Palette blocks={catalog.blocks} placed={arrangement.blocks} onAdd={addBlock} onFocus={setFocus} />
        </aside>
        <Canvas
          catalog={catalog}
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={connect}
          onDropBlock={addBlock}
          onFocus={setFocus}
        />
        <aside className={styles.side} aria-label="Details">
          <DetailsPanel catalog={catalog} focus={focus} />
          <BuildPanel
            base={catalog.base}
            result={result}
            onBuild={() => setBuilt({ key, result: build(arrangement, catalog) })}
          />
        </aside>
      </div>
    </ReactFlowProvider>
  )
}
