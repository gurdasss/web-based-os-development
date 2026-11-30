import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { Catalog, Design } from '../domain/types'
import { search, searchEntries, type Entry, type SearchPick } from '../search/search'
import { CategoryIcon } from './Icon'
import styles from './SearchMenu.module.css'

const WIDTH = 330
const HEIGHT = 400
const GAP = 12

function note({ pick, current }: Entry): string {
  if (pick.kind === 'part') return ''
  if (pick.kind === 'choice') return current ? 'Current' : 'Set'
  return current ? 'Added' : ''
}

interface Props {
  catalog: Catalog
  design: Design
  bounds: DOMRect
  at: { x: number; y: number }
  onPick: (pick: SearchPick, keepOpen: boolean) => void
  onClose: () => void
  onHighlight: (pick: SearchPick) => void
}

export function SearchMenu({ catalog, design, bounds, at, onPick, onClose, onHighlight }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [chosen, setChosen] = useState<string | null>(null)

  const groups = search(searchEntries(catalog, design), query)
  const results = groups.flatMap((group) => group.entries)
  // Until the user moves: the best match for what they typed, even if it is already so, so Enter never
  // picks some weaker match instead. With nothing typed, the first one that changes something.
  const suggested = query.trim() === '' ? results.find((entry) => !entry.current) : undefined
  const active = results.find(({ key }) => key === chosen) ?? suggested ?? results[0]

  const highlight = (entry: Entry) => {
    if (entry.key === active?.key && entry.key === chosen) return
    setChosen(entry.key)
    onHighlight(entry.pick)
  }

  const pick = (entry: Entry, keepOpen: boolean) => {
    if (keepOpen) {
      // Let the next-best result become active for the next pick.
      setChosen(null)
      input.current?.select()
    }
    onPick(entry.pick, keepOpen)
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
  }, [active?.key])

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return
    const index = active ? results.findIndex(({ key }) => key === active.key) : -1
    const move = (to: number) => {
      const target = results[(to + results.length) % results.length]
      if (target) highlight(target)
    }
    if (event.key === 'Escape') onClose()
    else if (event.key === 'ArrowDown') move(index + 1)
    else if (event.key === 'ArrowUp') move(index - 1)
    else if (event.key === 'Enter') {
      if (active && !event.repeat) pick(active, event.shiftKey)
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
  const optionId = (entry: Entry) => `search-${entry.key.replaceAll(' ', '-')}`

  return (
    <>
      <div className={styles.backdrop} onPointerDown={onClose} />
      <div
        className={styles.window}
        style={{ left, top, width, maxHeight: height }}
        role="dialog"
        aria-label="Search"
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
            aria-activedescendant={active ? optionId(active) : undefined}
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => {
              setQuery(event.target.value)
              setChosen(null)
            }}
          />
        </div>
        <div ref={list} id="search-results" className={styles.results} role="listbox" aria-label="Components">
          {groups.map((group) => (
            <div key={group.category} role="group" aria-label={group.category}>
              <div className={styles.category} aria-hidden="true">
                <CategoryIcon category={group.category} />
                {group.category}
              </div>
              {group.entries.map((entry) => (
                <div
                  key={entry.key}
                  id={optionId(entry)}
                  role="option"
                  aria-selected={entry.key === active?.key}
                  className={styles.option}
                  data-current={entry.current || undefined}
                  // Keep focus in the search box.
                  onPointerDown={(event) => event.preventDefault()}
                  // Not mouseenter: results scrolling under a still pointer must not steal the selection.
                  onPointerMove={() => highlight(entry)}
                  onClick={(event) => pick(entry, event.shiftKey)}
                >
                  <span>{entry.label}</span>
                  <small>{note(entry)}</small>
                </div>
              ))}
            </div>
          ))}
        </div>
        {results.length === 0 && <p className={styles.none} role="status">Nothing matches.</p>}
        <p className={styles.foot}><kbd>Enter</kbd> pick <kbd>Shift</kbd>+<kbd>Enter</kbd> pick more <kbd>Esc</kbd> close</p>
      </div>
    </>
  )
}
