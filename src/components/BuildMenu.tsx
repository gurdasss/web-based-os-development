import { useEffect, useRef, useState } from 'react'
import { buildStatus, type BuildResult } from '../domain/build'
import type { BaseConfig } from '../domain/types'
import { CONFIG_FILENAME, USAGE_FILENAME, usageReadme } from '../domain/usage'
import styles from './BuildMenu.module.css'
import { downloadText } from './download'

/** The design's live status, and the Build button with its result. */
export function BuildMenu({ base, result }: { base: BaseConfig; result: BuildResult }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    // Capture: the canvas stops some presses from bubbling.
    window.addEventListener('pointerdown', onPointerDown, true)
    return () => window.removeEventListener('pointerdown', onPointerDown, true)
  }, [open])

  return (
    <div
      ref={root}
      className={styles.build}
      onKeyDown={(event) => {
        if (event.key === 'Escape') setOpen(false)
      }}
    >
      <span role="status" className={result.ok ? styles.ok : styles.notOk}>{buildStatus(result)}</span>
      <button type="button" className="primary" aria-expanded={open} onClick={() => setOpen(!open)}>Build</button>
      {open && (
        <section className={styles.menu} aria-label="Build result">
          {result.ok ? (
            <>
              <h2>{buildStatus(result)}</h2>
              <p>{result.combination.label}</p>
              {result.custom.length > 0 && (
                <>
                  <p>These settings have not been booted:</p>
                  <ul>{result.custom.map((line) => <li key={line}>{line}</li>)}</ul>
                </>
              )}
              <button type="button" className="primary" onClick={() => downloadText(CONFIG_FILENAME, result.config)}>Download config</button>
              <button type="button" onClick={() => downloadText(USAGE_FILENAME, usageReadme(base))}>Download instructions</button>
              <details>
                <summary>Show the config</summary>
                <pre>{result.config}</pre>
              </details>
            </>
          ) : (
            <>
              <h2>Can't build this yet</h2>
              <ul>{result.issues.map((issue) => <li key={issue.message}>{issue.message}</li>)}</ul>
            </>
          )}
        </section>
      )}
    </div>
  )
}
