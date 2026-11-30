import { allParts, currentChoice, findBlock } from '../domain/catalog'
import type { Project } from '../domain/project'
import type { Catalog } from '../domain/types'
import styles from './ProjectPreview.module.css'

/** What a project is made of, at a glance. */
export function ProjectPreview({ project, catalog }: { project: Project; catalog: Catalog }) {
  const choices = allParts(catalog).flatMap((part) => currentChoice(part, project.choices)?.label ?? [])
  return (
    <div className={styles.preview} aria-hidden="true">
      <div className={styles.blocks}>
        {project.blocks.length === 0 && <em>No added components</em>}
        {project.blocks.map(({ block }) => <span key={block}>{findBlock(catalog, block)?.label ?? block}</span>)}
      </div>
      <div className={styles.base}>{choices.map((label) => <span key={label}>{label}</span>)}</div>
    </div>
  )
}
