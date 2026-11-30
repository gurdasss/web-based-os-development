import { addEdge, ReactFlowProvider, useEdgesState, useNodesState, type Connection, type Edge } from '@xyflow/react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { build, type BuildResult } from '../domain/build'
import { findBlock, findConnection } from '../domain/catalog'
import { cleanName, fitToCatalog, MAX_NAME_LENGTH, projectFilename, serializeProject, type Project } from '../domain/project'
import type { Arrangement, BlockId, Catalog } from '../domain/types'
import { garagePath } from '../route'
import { loadProject, saveProject } from '../storage'
import type { BlockNode } from './BlockNodeView'
import { BuildPanel } from './BuildPanel'
import { Canvas } from './Canvas'
import { DetailsPanel, type Focus } from './DetailsPanel'
import { downloadText } from './download'
import styles from './Editor.module.css'

const SAVE_DELAY = 400

export function Editor({ id, catalog }: { id: string; catalog: Catalog }) {
  const [opened] = useState(() => {
    const project = loadProject(id)
    return project && fitToCatalog(project, catalog)
  })
  if (!opened) {
    return (
      <main className={styles.missing}>
        <h1>Project not found</h1>
        <p>It may have been deleted, or it was made in another browser.</p>
        <a className="button" href={garagePath}>Back to the garage</a>
      </main>
    )
  }
  return (
    <ReactFlowProvider>
      <ProjectEditor opened={opened.project} notices={opened.notices} catalog={catalog} />
    </ReactFlowProvider>
  )
}

function ProjectEditor({ opened, notices, catalog }: { opened: Project; notices: string[]; catalog: Catalog }) {
  // A node's id is its block id, so each block is on the canvas at most once.
  const [nodes, setNodes, onNodesChange] = useNodesState<BlockNode>(
    opened.blocks.map(({ block, x, y }) => blockNode(catalog, block, { x, y })),
  )
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(
    opened.connections.map(([source, target]) => ({
      id: `${source}-${target}`, source, target, label: findConnection(catalog, [source, target])?.title,
    })),
  )
  const [name, setName] = useState(opened.name)
  const [focus, setFocus] = useState<Focus | null>(null)
  const [built, setBuilt] = useState<{ key: string; result: BuildResult } | null>(null)

  const arrangement: Arrangement = {
    blocks: nodes.map((node) => node.id),
    connections: edges.map((edge) => [edge.source, edge.target] as const),
  }
  // A build result only counts for the exact arrangement it was made from.
  const key = JSON.stringify(arrangement)
  const result = built?.key === key ? built.result : null

  const project: Project = {
    ...opened,
    name: cleanName(name),
    blocks: nodes.map(({ id, position }) => ({ block: id, x: position.x, y: position.y })),
    connections: arrangement.connections,
  }
  const stored = useAutosave(project)

  const addBlock = useCallback(
    (id: BlockId, position: { x: number; y: number }) => {
      if (!findBlock(catalog, id)) return
      setNodes((current) =>
        current.some((node) => node.id === id) ? current : [...current, blockNode(catalog, id, position)],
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
    <div className={styles.editor}>
      <header className={styles.header}>
        <a className={styles.back} href={garagePath}>← Garage</a>
        <input
          className={styles.name}
          aria-label="Project name"
          value={name}
          maxLength={MAX_NAME_LENGTH}
          onChange={(event) => setName(event.target.value)}
          onBlur={() => setName(cleanName(name))}
          onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
        />
        <span className={stored === 'failed' ? styles.failed : styles.saved}>
          {{ saved: 'Saved in this browser', saving: 'Saving…', failed: 'Not stored. Export to keep it' }[stored]}
        </span>
        <button type="button" onClick={() => downloadText(projectFilename(project.name), serializeProject(project))}>
          Export project
        </button>
      </header>
      <Canvas
        catalog={catalog}
        nodes={nodes}
        edges={edges}
        arrangement={arrangement}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={connect}
        onAddBlock={addBlock}
        onFocus={setFocus}
      />
      <aside className={styles.side} aria-label="Details">
        {notices.length > 0 && <ul className={styles.notices}>{notices.map((notice, i) => <li key={i}>{notice}</li>)}</ul>}
        <DetailsPanel catalog={catalog} placed={arrangement.blocks} focus={focus} />
        <BuildPanel
          base={catalog.base}
          result={result}
          onBuild={() => setBuilt({ key, result: build(arrangement, catalog) })}
        />
      </aside>
    </div>
  )
}

function blockNode(catalog: Catalog, id: BlockId, position: { x: number; y: number }): BlockNode {
  const block = findBlock(catalog, id)
  return { id, type: 'block', position, data: { label: block?.label ?? id, category: block?.category ?? '' } }
}

/** Saves shortly after the last change, and at once when the editor or page is left. */
function useAutosave(project: Project): 'saved' | 'saving' | 'failed' {
  const content = JSON.stringify([project.name, project.blocks, project.connections])
  const [outcome, setOutcome] = useState({ content, ok: true })
  const latest = useRef({ content, project, savedContent: content })

  const flush = useCallback(() => {
    const current = latest.current
    if (current.content === current.savedContent) return
    const ok = saveProject({ ...current.project, updatedAt: Date.now() })
    current.savedContent = current.content
    setOutcome({ content: current.content, ok })
  }, [])

  useLayoutEffect(() => {
    latest.current.content = content
    latest.current.project = project
  })

  useEffect(() => {
    const timer = setTimeout(flush, SAVE_DELAY)
    return () => clearTimeout(timer)
  }, [content, flush])

  useEffect(() => {
    window.addEventListener('pagehide', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [flush])

  if (outcome.content !== content) return 'saving'
  return outcome.ok ? 'saved' : 'failed'
}
