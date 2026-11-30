import { useEffect, useRef, useState } from 'react'
import { build } from '../domain/build'
import {
  arrangementOf, cleanName, copyProject, createProject, fitToCatalog, MAX_PROJECT_BYTES, parseProject,
  projectFilename, serializeProject, type Project,
} from '../domain/project'
import type { Catalog } from '../domain/types'
import { projectPath } from '../route'
import { deleteProject, listProjects, saveProject } from '../storage'
import { downloadText } from './download'
import styles from './Garage.module.css'
import { ProjectPreview } from './ProjectPreview'

const NOT_STORED = 'This browser would not store the project, so it lasts only until you close this page. Export it to keep it.'

export function Garage({ catalog }: { catalog: Catalog }) {
  const [projects, setProjects] = useState(listProjects)
  const [messages, setMessages] = useState<string[]>([])
  const [dragging, setDragging] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const refresh = () => setProjects(listProjects())

  // Re-read after mount: an editor being left saves as it unmounts. Also follows other tabs.
  useEffect(() => {
    refresh()
    window.addEventListener('storage', refresh)
    return () => window.removeEventListener('storage', refresh)
  }, [])

  const create = () => {
    const project = createProject('Untitled system', catalog.base.buildrootVersion)
    saveProject(project)
    window.location.hash = projectPath(project.id)
  }

  const store = (project: Project) => {
    const stored = saveProject(project)
    refresh()
    return stored ? [] : [NOT_STORED]
  }

  const importFiles = async (files: Iterable<File>) => {
    const report: string[] = []
    for (const file of files) {
      if (file.size > MAX_PROJECT_BYTES) {
        report.push(`${file.name}: This file is too large to be an OS Builder project.`)
        continue
      }
      try {
        const result = parseProject(await file.text())
        if (!result.ok) {
          report.push(`${file.name}: ${result.error}`)
          continue
        }
        const { project, notices } = fitToCatalog(copyProject(result.project), catalog)
        const problems = store(project)
        report.push(`Imported “${project.name}”.`, ...notices, ...problems)
      } catch {
        report.push(`${file.name}: This file could not be read.`)
      }
    }
    setMessages(report)
  }

  return (
    <div
      className={styles.page}
      data-dragging={dragging || undefined}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes('Files')) return
        event.preventDefault()
        setDragging(true)
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false)
      }}
      onDrop={(event) => {
        event.preventDefault()
        setDragging(false)
        void importFiles([...event.dataTransfer.files])
      }}
    >
      <main className={styles.content}>
        <header className={styles.header}>
          <div>
            <h1>OS Garage</h1>
            <p>Put together a Linux system from its parts, then build it with Buildroot {catalog.base.buildrootVersion}.</p>
          </div>
          <div className={styles.actions}>
            <button type="button" onClick={() => fileInput.current?.click()}>Import</button>
            <button type="button" className="primary" onClick={create}>New project</button>
          </div>
          <input
            ref={fileInput}
            className="visually-hidden"
            type="file"
            accept=".json,application/json"
            multiple
            tabIndex={-1}
            aria-label="Project files to import"
            onChange={(event) => {
              const files = [...(event.target.files ?? [])]
              event.target.value = ''
              void importFiles(files)
            }}
          />
        </header>

        <div role="status">
          {messages.length > 0 && (
            <div className={styles.messages}>
              <ul>{messages.map((message, index) => <li key={index}>{message}</li>)}</ul>
              <button type="button" className="quiet" onClick={() => setMessages([])}>Dismiss</button>
            </div>
          )}
        </div>

        {projects.length === 0 ? (
          <section className={styles.empty}>
            <h2>Your garage is empty</h2>
            <p>Start a new project, or drop an exported project file here.</p>
          </section>
        ) : (
          <ul className={styles.grid} aria-label="Projects">
            {projects.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                catalog={catalog}
                onDuplicate={() => setMessages(store(copyProject(project, `${project.name} copy`)))}
                onRename={(name) => setMessages(store({ ...project, name: cleanName(name), updatedAt: Date.now() }))}
                onDelete={() => {
                  deleteProject(project.id)
                  refresh()
                }}
              />
            ))}
          </ul>
        )}
        <footer className={styles.footer}>Projects stay in this browser. Export one to back it up or move it.</footer>
      </main>
    </div>
  )
}

interface CardProps {
  project: Project
  catalog: Catalog
  onDuplicate: () => void
  onRename: (name: string) => void
  onDelete: () => void
}

function ProjectCard({ project, catalog, onDuplicate, onRename, onDelete }: CardProps) {
  const [mode, setMode] = useState<'view' | 'rename' | 'delete'>('view')
  const fitted = fitToCatalog(project, catalog).project
  const ready = build(arrangementOf(fitted), catalog, fitted.settings).ok

  return (
    <li className={styles.card}>
      <a className={styles.open} href={projectPath(project.id)} aria-label={`Open ${project.name}`}>
        <ProjectPreview project={fitted} catalog={catalog} />
      </a>
      {mode === 'rename' ? (
        <form
          className={styles.rename}
          onSubmit={(event) => {
            event.preventDefault()
            onRename(String(new FormData(event.currentTarget).get('name') ?? ''))
            setMode('view')
          }}
        >
          <input name="name" defaultValue={project.name} aria-label="Project name" autoFocus maxLength={80}
            onKeyDown={(event) => event.key === 'Escape' && setMode('view')} />
          <button type="submit">Save</button>
        </form>
      ) : (
        <div className={styles.info}>
          <h2>{project.name}</h2>
          <p>
            <span className={ready ? styles.ready : undefined}>{ready ? 'Ready to export' : 'In progress'}</span>
            {' · '}
            <time dateTime={new Date(project.updatedAt).toISOString()}>
              {new Date(project.updatedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
            </time>
          </p>
        </div>
      )}
      {mode === 'delete' ? (
        <div className={styles.cardActions}>
          <span>Delete for good?</span>
          <button type="button" className={styles.danger} onClick={onDelete}>Delete</button>
          <button type="button" autoFocus onClick={() => setMode('view')}>Keep</button>
        </div>
      ) : (
        <div className={styles.cardActions}>
          <button type="button" className="quiet" onClick={() => setMode('rename')}>Rename</button>
          <button type="button" className="quiet" onClick={onDuplicate}>Duplicate</button>
          <button type="button" className="quiet" onClick={() => downloadText(projectFilename(project.name), serializeProject(project))}>Export</button>
          <button type="button" className="quiet" onClick={() => setMode('delete')}>Delete</button>
        </div>
      )}
    </li>
  )
}
