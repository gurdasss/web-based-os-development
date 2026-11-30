import { ReactFlowProvider, useNodesState } from '@xyflow/react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { build } from '../domain/build'
import { findBlock } from '../domain/catalog'
import {
  cleanName, designOf, fitToCatalog, MAX_NAME_LENGTH, projectFilename, serializeProject, type Project,
} from '../domain/project'
import type { Catalog } from '../domain/types'
import { garagePath } from '../route'
import type { SearchPick } from '../search/search'
import { loadProject, saveProject } from '../storage'
import type { BlockNode } from './BlockNodeView'
import { BuildMenu } from './BuildMenu'
import { Canvas } from './Canvas'
import { DetailsPanel } from './DetailsPanel'
import { downloadText } from './download'
import styles from './Editor.module.css'
import type { Focus } from './focus'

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
  const [choices, setChoices] = useState(opened.choices)
  const [settings, setSettings] = useState(opened.settings)
  const [name, setName] = useState(opened.name)
  const [selection, setSelection] = useState<Focus | null>(null)
  const [hover, setHover] = useState<Focus | null>(null)
  const side = useRef<HTMLElement>(null)

  const project: Project = {
    ...opened,
    name: cleanName(name),
    blocks: nodes.map(({ id, position }) => ({ block: id, x: position.x, y: position.y })),
    choices,
    settings,
  }
  const design = designOf(project)
  const stored = useAutosave(project)

  const typingInDetails = () =>
    document.activeElement instanceof HTMLInputElement && document.activeElement.type === 'text' &&
    side.current?.contains(document.activeElement) === true

  const select = useCallback((focus: Focus | null) => {
    // The canvas keeps the browser from moving focus, so leave the field explicitly.
    if (typingInDetails()) (document.activeElement as HTMLElement).blur()
    setSelection(focus)
    setHover(null)
  }, [])

  // Passing over something must not take away the field being typed in.
  const preview = useCallback((focus: Focus | null) => {
    if (focus === null || !typingInDetails()) setHover(focus)
  }, [])

  const choose = (part: string, choice: string) => setChoices((current) => ({ ...current, [part]: choice }))

  const pick = (picked: SearchPick, position: { x: number; y: number }) => {
    if (picked.kind === 'block') {
      setNodes((current) =>
        current.some((node) => node.id === picked.id) || !findBlock(catalog, picked.id)
          ? current
          : [...current, blockNode(catalog, picked.id, position)],
      )
      select(picked)
    } else if (picked.kind === 'choice') {
      choose(picked.part, picked.choice)
      select({ kind: 'part', id: picked.part })
    } else select(picked)
  }

  const removeBlock = useCallback(
    (id: string) => {
      setNodes((current) => current.filter((node) => node.id !== id))
      setSelection(null)
      setHover(null)
    },
    [setNodes],
  )

  const changeSetting = (id: string, value: string) => {
    const isDefault = catalog.settings.some((setting) => setting.id === id && setting.default === value)
    // Only changed settings are kept.
    setSettings((current) => Object.fromEntries([
      ...Object.entries(current).filter(([other]) => other !== id),
      ...(isDefault ? [] : [[id, value]]),
    ]))
  }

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
          {{ saved: 'Saved in this browser', saving: 'Saving…', failed: 'Not stored. Download it to keep it' }[stored]}
        </span>
        <button type="button" onClick={() => downloadText(projectFilename(project.name), serializeProject(project))}>
          Download project file
        </button>
        <BuildMenu base={catalog.base} result={build(design, catalog)} />
      </header>
      <Canvas
        catalog={catalog}
        design={design}
        nodes={nodes}
        onNodesChange={onNodesChange}
        selection={selection}
        onSelect={select}
        onHover={preview}
        onPick={pick}
        onRemoveBlock={removeBlock}
      />
      <aside ref={side} className={styles.side} aria-label="Details">
        {notices.length > 0 && <ul className={styles.notices}>{notices.map((notice, i) => <li key={i}>{notice}</li>)}</ul>}
        <DetailsPanel
          catalog={catalog}
          design={design}
          focus={hover ?? selection}
          onChoose={choose}
          onChangeSetting={changeSetting}
          onRemoveBlock={removeBlock}
        />
      </aside>
    </div>
  )
}

function blockNode(catalog: Catalog, id: string, position: { x: number; y: number }): BlockNode {
  const block = findBlock(catalog, id)
  return { id, type: 'block', position, data: { label: block?.label ?? id, category: block?.category ?? '' } }
}

/** Saves shortly after the last change, and at once when the editor or page is left. */
function useAutosave(project: Project): 'saved' | 'saving' | 'failed' {
  const content = JSON.stringify([project.name, project.blocks, project.choices, project.settings])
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
