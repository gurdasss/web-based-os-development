import { parseProject, serializeProject, type Project } from './domain/project'

const PREFIX = 'os-builder:project:'
// Keeps this visit's work usable when the browser refuses to store it.
const unsaved = new Map<string, Project>()

export function loadProject(id: string): Project | null {
  return unsaved.get(id) ?? read(PREFIX + id)
}

/** Most recently changed first. Unreadable entries are skipped, never deleted. */
export function listProjects(): Project[] {
  const projects = new Map<string, Project>()
  for (const key of storedKeys()) {
    const project = read(key)
    if (project) projects.set(project.id, project)
  }
  for (const project of unsaved.values()) projects.set(project.id, project)
  return [...projects.values()].sort((a, b) => b.updatedAt - a.updatedAt)
}

/** Returns false if the browser could not store it; it is then kept for this visit only. */
export function saveProject(project: Project): boolean {
  try {
    localStorage.setItem(PREFIX + project.id, serializeProject(project))
    unsaved.delete(project.id)
    return true
  } catch {
    unsaved.set(project.id, project)
    return false
  }
}

export function deleteProject(id: string): void {
  unsaved.delete(id)
  try {
    localStorage.removeItem(PREFIX + id)
  } catch {
    // Storage is unavailable, so there was nothing stored.
  }
}

function storedKeys(): string[] {
  try {
    return Object.keys(localStorage).filter((key) => key.startsWith(PREFIX))
  } catch {
    return []
  }
}

function read(key: string): Project | null {
  try {
    const text = localStorage.getItem(key)
    const result = text === null ? null : parseProject(text)
    return result?.ok && PREFIX + result.project.id === key ? result.project : null
  } catch {
    return null
  }
}
