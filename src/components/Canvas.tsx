import { Background, Controls, ReactFlow, useReactFlow, type NodeTypes, type OnNodesChange } from '@xyflow/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { activeLinks } from '../domain/catalog'
import type { Catalog, Design } from '../domain/types'
import type { SearchPick } from '../search/search'
import { baseLayout } from './baseLayout'
import { BaseSystem } from './BaseSystem'
import { BlockNodeView, type BlockNode } from './BlockNodeView'
import styles from './Canvas.module.css'
import type { Focus } from './focus'
import { SearchMenu } from './SearchMenu'

const nodeTypes: NodeTypes = { block: BlockNodeView }
// Until a block has been measured.
const BLOCK_SIZE = { width: 200, height: 54 }
const STACK_STEP = 80
// Clear of the zoom buttons and the + button.
const FIT = { padding: { top: '16px', bottom: '16px', left: '60px', right: '84px' } } as const
// Where keys already mean something. Parts and links only show details, so canvas keys work there.
const HAS_OWN_KEYS = 'input, textarea, select, button:not([data-canvas-item]), a, summary, [contenteditable]'

interface Point {
  x: number
  y: number
}

interface Props {
  catalog: Catalog
  design: Design
  nodes: BlockNode[]
  onNodesChange: OnNodesChange<BlockNode>
  selection: Focus | null
  onSelect: (focus: Focus | null) => void
  /** Shown in the details while it lasts; null goes back to the selection. */
  onHover: (focus: Focus | null) => void
  /** `position` is where a new block would go. */
  onPick: (pick: SearchPick, position: Point) => void
  onRemoveBlock: (id: string) => void
}

export function Canvas({ catalog, design, nodes, onNodesChange, selection, onSelect, onHover, onPick, onRemoveBlock }: Props) {
  const { screenToFlowPosition, fitBounds } = useReactFlow()
  const canvas = useRef<HTMLElement>(null)
  const pointer = useRef<Point | null>(null)
  const [menu, setMenu] = useState<{ key: number; at: Point; picked: number } | null>(null)
  const menuOpen = menu !== null

  const rects = new Map(
    nodes.map(({ id, position, measured }) => [
      id, { ...position, width: measured?.width ?? BLOCK_SIZE.width, height: measured?.height ?? BLOCK_SIZE.height },
    ]),
  )
  const { layers } = catalog.base
  const { region, foundation, parts } = baseLayout([...rects.values()], layers.map((layer) => layer.parts.length))
  const partRect = (id: string) => {
    const row = layers.findIndex((layer) => layer.parts.some((part) => part.id === id))
    return parts[row]?.[layers[row]?.parts.findIndex((part) => part.id === id) ?? -1]
  }
  const links = activeLinks(catalog, design).flatMap(({ link, met }) => {
    const from = rects.get(link.block)
    const to = partRect(link.part)
    return from && to ? [{ link, met, from, to }] : []
  })

  const openSearch = useCallback((at: Point | null) => {
    const bounds = canvas.current!.getBoundingClientRect()
    const centre = { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 3 }
    setMenu((previous) => ({ key: (previous?.key ?? 0) + 1, at: at ?? centre, picked: 0 }))
  }, [])
  const closeMenu = useCallback(() => {
    setMenu(null)
    onHover(null)
  }, [onHover])

  useEffect(() => {
    if (menuOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (event.target instanceof Element && event.target.closest(HAS_OWN_KEYS)) return
      const focusedBlock = event.target instanceof Element ? event.target.closest<HTMLElement>('.react-flow__node')?.dataset.id : undefined
      if (event.key === ' ') {
        if (!event.repeat) openSearch(pointer.current)
      } else if (event.key === 'Enter' && focusedBlock) onSelect({ kind: 'block', id: focusedBlock })
      else if ((event.key === 'Delete' || event.key === 'Backspace') && selection?.kind === 'block') onRemoveBlock(selection.id)
      else return
      event.preventDefault()
      event.stopPropagation()
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [menuOpen, openSearch, selection, onSelect, onRemoveBlock])

  return (
    <main
      ref={canvas}
      className={styles.canvas}
      onPointerMove={(event) => (pointer.current = { x: event.clientX, y: event.clientY })}
      onPointerLeave={() => (pointer.current = null)}
      onContextMenu={(event) => {
        if (event.target instanceof HTMLInputElement) return
        event.preventDefault()
        openSearch({ x: event.clientX, y: event.clientY })
      }}
    >
      <ReactFlow
        nodes={nodes.map((node) => {
          const selected = selection?.kind === 'block' && selection.id === node.id
          return (node.selected ?? false) === selected ? node : { ...node, selected }
        })}
        nodeTypes={nodeTypes}
        className="dark"
        onNodesChange={onNodesChange}
        // Selection is ours, so that blocks, parts and links all select alike.
        elementsSelectable={false}
        nodesConnectable={false}
        deleteKeyCode={null}
        panActivationKeyCode={null}
        panOnDrag={[0, 1]}
        minZoom={0.2}
        onInit={() => void fitBounds(region, FIT)}
        onNodeMouseEnter={(_, node) => onHover({ kind: 'block', id: node.id })}
        onNodeMouseLeave={() => onHover(null)}
        onNodeClick={(_, node) => onSelect({ kind: 'block', id: node.id })}
        onNodeDragStart={(_, node) => onSelect({ kind: 'block', id: node.id })}
        onPaneClick={() => onSelect(null)}
      >
        <Background gap={22} />
        <BaseSystem
          catalog={catalog}
          design={design}
          region={region}
          foundation={foundation}
          parts={parts}
          links={links}
          selection={selection}
          onHover={onHover}
          onSelect={onSelect}
        />
        <Controls showInteractive={false} onFitView={() => void fitBounds(region, FIT)} />
      </ReactFlow>

      {nodes.length === 0 && !menuOpen && (
        <p className={styles.empty}>
          <span><kbd>Right-click</kbd> or <kbd>Space</kbd> to add a component</span>
          <span>Click a part of the base system to change it</span>
        </p>
      )}

      <button type="button" className={styles.add} title="Add a component" aria-label="Add a component" onClick={() => openSearch(null)}>+</button>

      {menu && (
        <SearchMenu
          key={menu.key}
          catalog={catalog}
          design={design}
          bounds={canvas.current!.getBoundingClientRect()}
          at={menu.at}
          onClose={closeMenu}
          onPick={(pick, keepOpen) => {
            const { x, y } = screenToFlowPosition(menu.at)
            onPick(pick, { x: x - BLOCK_SIZE.width / 2, y: y - BLOCK_SIZE.height / 2 + menu.picked * STACK_STEP })
            if (keepOpen) setMenu({ ...menu, picked: menu.picked + (pick.kind === 'block' ? 1 : 0) })
            else closeMenu()
          }}
          onHighlight={(pick) => onHover(pick.kind === 'block' ? pick : { kind: 'part', id: pick.kind === 'part' ? pick.id : pick.part })}
        />
      )}
    </main>
  )
}
