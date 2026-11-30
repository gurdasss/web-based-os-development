import { afterEach, describe, expect, it, vi } from 'vitest'
import { createProject } from './domain/project'
import { parseRoute, projectPath } from './route'
import { deleteProject, listProjects, loadProject, saveProject } from './storage'

afterEach(() => {
  vi.restoreAllMocks()
  for (const { id } of listProjects()) deleteProject(id)
  localStorage.clear()
})

describe('storage', () => {
  it('saves, lists newest first and deletes', () => {
    const older = createProject('Older', 'v', 1)
    const newer = createProject('Newer', 'v', 2)
    expect(saveProject(newer) && saveProject(older)).toBe(true)
    expect(listProjects()).toEqual([newer, older])
    deleteProject(newer.id)
    expect(loadProject(newer.id)).toBeNull()
  })

  it('skips damaged entries without deleting them', () => {
    localStorage.setItem('os-builder:project:bad', '{')
    localStorage.setItem('unrelated', 'x')
    expect(listProjects()).toEqual([])
    expect(localStorage.getItem('os-builder:project:bad')).toBe('{')
  })

  it('keeps the project for this visit when the browser refuses to store it', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    const project = createProject('Big', 'v')
    expect(saveProject(project)).toBe(false)
    expect(loadProject(project.id)).toEqual(project)
    expect(listProjects()).toEqual([project])
  })
})

describe('routes', () => {
  it('round-trips ids and falls back to the garage', () => {
    expect(parseRoute(projectPath('a/b'))).toEqual({ page: 'project', id: 'a/b' })
    for (const hash of ['', '#/', '#/p/', '#/p/%']) expect(parseRoute(hash)).toEqual({ page: 'garage' })
  })
})
