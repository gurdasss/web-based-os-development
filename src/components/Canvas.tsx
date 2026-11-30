import {
  Background, ConnectionMode, Controls, ReactFlow, useReactFlow,
  type Connection, type Edge, type EdgeTypes, type NodeTypes, type OnConnectEnd, type OnEdgesChange, type OnNodesChange,
} from '@xyflow/react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { findConnection, pairKey } from '../domain/catalog'
import type { Arrangement, BlockId, Catalog, SettingValues } from '../domain/types'
import { pieItems } from '../pie/layout'
import type { Action } from '../search/search'
import { BlockNodeView, type BlockNode } from './BlockNodeView'
import { baseRegion } from './baseLayout'
import { BaseSystem } from './BaseSystem'
import styles from './Canvas.module.css'
import type { Focus } from './DetailsPanel'
import { LinkEdge } from './LinkEdge'
import { FLICK, PieMenu } from './PieMenu'
import { SearchMenu } from './SearchMenu'

const nodeTypes: NodeTypes = { block: BlockNodeView }
const edgeTypes: EdgeTypes = { link: LinkEdge }
// Roughly half a block, so a new one lands centred where the menu was opened.
const HALF_BLOCK = { x: 90, y: 27 }
const STACK_STEP = 80
// Until a block has been measured.
const BLOCK_SIZE = { width: 200, height: 54 }
// Clear of the zoom buttons and the + button.
const FIT = { padding: { top: '16px', bottom: '16px', left: '60px', right: '84px' } } as const
/** Holding the right button still for this long shows the pie. */
const HOLD_MS = 220
// Where Space already means something. Base parts only show details, so there it opens the search.
const TYPING = 'input, textarea, select, button:not([data-base-part]), a, summary, [contenteditable]'

interface Point {
  x: number
  y: number
}

interface Props {
  catalog: Catalog
  nodes: BlockNode[]
  edges: Edge[]
  arrangement: Arrangement
  onNodesChange: OnNodesChange<BlockNode>
  onEdgesChange: OnEdgesChange
  onConnect: (connection: Connection) => void
  onAddBlock: (id: BlockId, position: Point) => void
  values: SettingValues
  selectedPart: string | null
  onSelectPart: (part: string | null) => void
  /** Shown in the details while it lasts; null goes back to the selection. */
  onHover: (focus: Focus | null) => void
}

type Menu =
  | { kind: 'pie'; key: number; at: Point }
  | { kind: 'search'; key: number; at: Point; from: BlockId | null; added: number }

export function Canvas({ catalog, nodes, edges, arrangement, onNodesChange, onEdgesChange, onConnect, onAddBlock, values, selectedPart, onSelectPart, onHover }: Props) {
  const { screenToFlowPosition, fitBounds } = useReactFlow()
  const canvas = useRef<HTMLElement>(null)
  const pointer = useRef<Point | null>(null)
  const endPress = useRef<(() => void) | null>(null)
  const [menu, setMenu] = useState<Menu | null>(null)
  const { region, foundationTop } = baseRegion(
    nodes.map(({ position, measured }) => ({
      ...position,
      width: measured?.width ?? BLOCK_SIZE.width,
      height: measured?.height ?? BLOCK_SIZE.height,
    })),
    catalog.base.layers.length,
  )
  const items = useMemo(() => pieItems(catalog.blocks), [catalog])
  const menuOpen = menu !== null

  const centre = useCallback((): Point => {
    const bounds = canvas.current!.getBoundingClientRect()
    return { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 }
  }, [])
  const openSearch = useCallback((at: Point, from: BlockId | null = null) => {
    setMenu((previous) => ({ kind: 'search', key: (previous?.key ?? 0) + 1, at, from, added: 0 }))
  }, [])
  const closeMenu = useCallback(() => {
    setMenu(null)
    onHover(null)
  }, [onHover])

  useEffect(() => {
    if (menuOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== ' ' || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
      if (event.target instanceof Element && event.target.closest(TYPING)) return
      event.preventDefault()
      // Keep React Flow from also treating Space as "select the focused block".
      event.stopPropagation()
      openSearch(pointer.current ?? centre())
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [menuOpen, openSearch, centre])

  useEffect(() => () => endPress.current?.(), [])

  /**
   * A right click opens the search; holding or flicking opens the pie. Uses pointer events, not
   * contextmenu: Windows fires that on release, too late for a flick.
   */
  const pressRight = (at: Point) => {
    endPress.current?.()
    setMenu(null)
    // Synchronously, so the pie is already listening if the button is released in the next event.
    const openPie = () => {
      finish()
      flushSync(() => setMenu((previous) => ({ kind: 'pie', key: (previous?.key ?? 0) + 1, at })))
    }
    const moved = (event: PointerEvent) => Math.hypot(event.clientX - at.x, event.clientY - at.y) >= FLICK
    const onMove = (event: PointerEvent) => {
      if (moved(event)) openPie()
    }
    const onUp = (event: PointerEvent) => {
      if (event.button !== 2) return
      finish()
      openSearch(at)
    }
    const timer = setTimeout(openPie, HOLD_MS)
    const finish = () => {
      clearTimeout(timer)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', finish)
      window.removeEventListener('blur', finish)
      endPress.current = null
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', finish)
    window.addEventListener('blur', finish)
    endPress.current = finish
  }

  const addAt = (id: BlockId, at: Point, offsetY = 0) => {
    const { x, y } = screenToFlowPosition(at)
    onAddBlock(id, { x: x - HALF_BLOCK.x, y: y - HALF_BLOCK.y + offsetY })
  }

  const pickFromSearch = (open: Extract<Menu, { kind: 'search' }>, id: BlockId, action: Action, keepOpen: boolean) => {
    if (action !== 'connect') addAt(id, open.at, open.added * STACK_STEP)
    if (open.from !== null && action !== 'add') {
      onConnect({ source: open.from, target: id, sourceHandle: null, targetHandle: null })
    }
    if (keepOpen) setMenu({ ...open, added: open.added + (action === 'connect' ? 0 : 1) })
    else closeMenu()
  }

  const onConnectEnd: OnConnectEnd = (event, { fromNode, toNode }) => {
    if (!fromNode || toNode) return
    const end = 'changedTouches' in event ? event.changedTouches[0] : event
    if (!end) return
    const at = { x: end.clientX, y: end.clientY }
    const bounds = canvas.current!.getBoundingClientRect()
    if (at.x < bounds.left || at.x > bounds.right || at.y < bounds.top || at.y > bounds.bottom) return
    openSearch(at, fromNode.id)
  }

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

  const inSearch = (target: EventTarget) => target instanceof Element && target.closest('[data-search-window]') !== null

  return (
    <main
      ref={canvas}
      className={styles.canvas}
      onPointerMove={(event) => (pointer.current = { x: event.clientX, y: event.clientY })}
      onPointerLeave={() => (pointer.current = null)}
      onPointerDownCapture={(event) => {
        if (event.button !== 2 || inSearch(event.target)) return
        event.preventDefault()
        event.stopPropagation()
        pressRight({ x: event.clientX, y: event.clientY })
      }}
      onContextMenu={(event) => {
        if (!(event.target instanceof HTMLInputElement)) event.preventDefault()
      }}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        connectionMode={ConnectionMode.Loose}
        className="dark"
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onConnectEnd={onConnectEnd}
        isValidConnection={isValidConnection}
        onNodeMouseEnter={(_, node) => onHover({ kind: 'block', id: node.id })}
        onNodeMouseLeave={() => onHover(null)}
        onEdgeMouseEnter={(_, edge) => onHover({ kind: 'connection', pair: [edge.source, edge.target] })}
        onEdgeMouseLeave={() => onHover(null)}
        onPaneClick={() => onSelectPart(null)}
        deleteKeyCode={menuOpen ? null : ['Delete', 'Backspace']}
        panOnDrag={[0, 1]}
        panActivationKeyCode={null}
        connectionRadius={40}
        minZoom={0.2}
        onInit={() => void fitBounds(region, FIT)}
      >
        <Background gap={22} />
        <BaseSystem
          catalog={catalog}
          placed={arrangement.blocks}
          region={region}
          foundationTop={foundationTop}
          values={values}
          selected={selectedPart}
          onHover={(id) => onHover(id === null ? null : { kind: 'part', id })}
          onSelect={onSelectPart}
        />
        <Controls showInteractive={false} onFitView={() => void fitBounds(region, FIT)} />
      </ReactFlow>

      {catalog.blocks.length === 0 ? (
        <p className={styles.empty}>No components yet. They will come from the grounding phase: Buildroot configs built and booted by hand.</p>
      ) : (
        nodes.length === 0 && !menuOpen && (
          <p className={styles.empty}>
            <span><kbd>Right-click</kbd> or <kbd>Space</kbd> to search for a component</span>
            <span>Hold the right button and flick to add one by direction</span>
          </p>
        )
      )}

      <button type="button" className={styles.add} title="Add a component" aria-label="Add a component" onClick={() => openSearch(centre())}>+</button>

      {menu?.kind === 'pie' && (
        <PieMenu
          key={menu.key}
          items={items}
          placed={arrangement.blocks}
          bounds={canvas.current!.getBoundingClientRect()}
          at={menu.at}
          onClose={closeMenu}
          onPick={(id) => {
            addAt(id, menu.at)
            closeMenu()
          }}
          onHighlight={(id) => onHover({ kind: 'block', id })}
        />
      )}
      {menu?.kind === 'search' && (
        <SearchMenu
          key={menu.key}
          catalog={catalog}
          arrangement={arrangement}
          from={menu.from}
          bounds={canvas.current!.getBoundingClientRect()}
          at={menu.at}
          onClose={closeMenu}
          onPick={(id, action, keepOpen) => pickFromSearch(menu, id, action, keepOpen)}
          onHighlight={(id) => onHover({ kind: 'block', id })}
        />
      )}
    </main>
  )
}
