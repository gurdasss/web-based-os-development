import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { findBlock } from '../domain/catalog'
import type { Arrangement, BlockId, Catalog } from '../domain/types'
import { actionFor, compatibleBlocks, searchBlocks, type Action } from '../search/search'
import { CategoryIcon } from './Icon'
import styles from './SearchMenu.module.css'

const WIDTH = 330
const HEIGHT = 400
const GAP = 12

const ACTION_LABELS: Readonly<Record<Action, string>> = {
  add: '', 'add-connected': 'Add and connect', connect: 'Connect', none: 'On the canvas',
}

interface Props {
  catalog: Catalog
  arrangement: Arrangement
  /** The block a wire was dragged from, if that is how the window was opened. */
  from: BlockId | null
  bounds: DOMRect
  at: { x: number; y: number }
  onPick: (id: BlockId, action: Action, keepOpen: boolean) => void
  onClose: () => void
  onHighlight: (id: BlockId) => void
}

export function SearchMenu({ catalog, arrangement, from, bounds, at, onPick, onClose, onHighlight }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [contextual, setContextual] = useState(from !== null)
  const [chosen, setChosen] = useState<BlockId | null>(null)

  const source = from !== null && contextual ? compatibleBlocks(catalog, from) : catalog.blocks
  const groups = searchBlocks(source, query)
  const results = groups.flatMap((group) => group.blocks)
  const action = (id: BlockId) => actionFor(catalog, arrangement, id, from)
  // Until the user moves: the best match for what they typed, even if it is already placed, so Enter
  // never adds some weaker match instead. With nothing typed, the first one that does something.
  const suggested = query.trim() === '' ? results.find(({ id }) => action(id) !== 'none') : undefined
  const active = results.find(({ id }) => id === chosen) ?? suggested ?? results[0]

  const highlight = (id: BlockId) => {
    if (id === active?.id && id === chosen) return
    setChosen(id)
    onHighlight(id)
  }

  const pick = (id: BlockId, keepOpen: boolean) => {
    const what = action(id)
    if (what === 'none') return
    // Let the next-best result become active for the next pick.
    if (keepOpen) {
      setChosen(null)
      input.current?.select()
    }
    onPick(id, what, keepOpen)
  }

  useLayoutEffect(() => {
    const previous = document.activeElement
    input.current?.focus({ preventScroll: true })
    return () => {
      if (previous instanceof HTMLElement && previous !== document.body) previous.focus({ preventScroll: true })
    }
  }, [])

  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest' })
  }, [active?.id])

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return
    const index = active ? results.indexOf(active) : -1
    const move = (to: number) => {
      const target = results[(to + results.length) % results.length]
      if (target) highlight(target.id)
    }
    if (event.key === 'Escape') onClose()
    else if (event.key === 'ArrowDown') move(index + 1)
    else if (event.key === 'ArrowUp') move(index - 1)
    else if (event.key === 'Enter' && event.target === input.current) {
      if (active && !event.repeat) pick(active.id, event.shiftKey)
    } else {
      // Keep typing (Space, Delete, ...) away from the canvas.
      event.stopPropagation()
      return
    }
    event.preventDefault()
    event.stopPropagation()
  }

  const width = Math.min(WIDTH, bounds.width - GAP * 2)
  const height = Math.min(HEIGHT, bounds.height - GAP * 2)
  const left = Math.max(GAP, Math.min(at.x - bounds.left, bounds.width - width - GAP))
  const top = Math.max(GAP, Math.min(at.y - bounds.top, bounds.height - height - GAP))
  const optionId = (id: BlockId) => `search-${id}`
  const fromLabel = from === null ? null : (findBlock(catalog, from)?.label ?? from)

  return (
    <>
      <div className={styles.backdrop} onPointerDown={onClose} />
      <div
        className={styles.window}
        style={{ left, top, width, maxHeight: height }}
        role="dialog"
        aria-label="Add a component"
        data-search-window
        onKeyDown={onKeyDown}
      >
        <div className={styles.head}>
          <input
            ref={input}
            type="text"
            value={query}
            placeholder="Search components or BR2_ options"
            role="combobox"
            aria-label="Search components"
            aria-expanded="true"
            aria-controls="search-results"
            aria-activedescendant={active ? optionId(active.id) : undefined}
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => {
              setQuery(event.target.value)
              setChosen(null)
            }}
          />
          {from !== null && (
            <label className={styles.context}>
              <input
                type="checkbox"
                checked={contextual}
                onChange={(event) => {
                  setContextual(event.target.checked)
                  setChosen(null)
                  input.current?.focus()
                }}
              />
              Only what connects to {fromLabel}
            </label>
          )}
        </div>
        <div ref={list} id="search-results" className={styles.results} role="listbox" aria-label="Components">
          {groups.map((group) => (
            <div key={group.category} role="group" aria-label={group.category}>
              <div className={styles.category} aria-hidden="true">
                <CategoryIcon category={group.category} />
                {group.category}
              </div>
              {group.blocks.map((block) => {
                const what = action(block.id)
                return (
                  <div
                    key={block.id}
                    id={optionId(block.id)}
                    role="option"
                    aria-selected={block.id === active?.id}
                    aria-disabled={what === 'none'}
                    className={styles.option}
                    // Keep focus in the search box.
                    onPointerDown={(event) => event.preventDefault()}
                    // Not mouseenter: results scrolling under a still pointer must not steal the selection.
                    onPointerMove={() => highlight(block.id)}
                    onClick={(event) => pick(block.id, event.shiftKey)}
                  >
                    <span>{block.label}</span>
                    <small>{ACTION_LABELS[what]}</small>
                  </div>
                )
              })}
            </div>
          ))}
        </div>
        {results.length === 0 && (
          <p className={styles.none} role="status">
            {query.trim() === '' && contextual && from !== null
              ? `Nothing in the catalog connects to ${fromLabel} yet.`
              : 'No components match.'}
          </p>
        )}
        <p className={styles.foot}><kbd>Enter</kbd> add <kbd>Shift</kbd>+<kbd>Enter</kbd> add more <kbd>Esc</kbd> close</p>
      </div>
    </>
  )
}
