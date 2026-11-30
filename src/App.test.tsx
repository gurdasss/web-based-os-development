import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { App } from './App'
import { catalog as shipped } from './catalog'
import { createProject, serializeProject, type Project } from './domain/project'
import type { Catalog } from './domain/types'
import { projectPath } from './route'
import { listProjects, saveProject } from './storage'
import { fixtureCatalog } from './test/fixtures'

const goTo = (hash: string) =>
  act(() => {
    window.location.hash = hash
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  })

const project = (change: Partial<Project> = {}): Project => ({
  ...createProject('Mine', fixtureCatalog.base.buildrootVersion, 1000), ...change,
})

const edit = (saved: Project, catalog: Catalog = fixtureCatalog) => {
  saveProject(saved)
  window.location.hash = projectPath(saved.id)
  return render(<App catalog={catalog} />)
}

const press = (key: string, target: Element = document.body) => fireEvent.keyDown(target, { key })
const searchBox = () => screen.queryByRole('combobox')
const type = (value: string) => fireEvent.change(searchBox()!, { target: { value } })
const option = (name: string) => screen.getByRole('option', { name: new RegExp(name) })
const importFile = (text: string) =>
  fireEvent.change(screen.getByLabelText('Project files to import'), {
    target: { files: [new File([text], 'p.json', { type: 'application/json' })] },
  })

beforeEach(() => {
  localStorage.clear()
  window.location.hash = ''
})

describe('garage', () => {
  it('creates a project and opens it', async () => {
    render(<App catalog={fixtureCatalog} />)
    expect(screen.getByText('Your garage is empty')).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'New project' }))
    await waitFor(() => expect(screen.getByLabelText('Project name')).toBeDefined())
    expect(listProjects()).toHaveLength(1)
  })

  it('imports a copy without touching the original, and reports what it left out', async () => {
    const original = project({ blocks: [{ block: 'a', x: 0, y: 0 }, { block: 'gone', x: 1, y: 1 }] })
    saveProject(original)
    render(<App catalog={fixtureCatalog} />)
    importFile(serializeProject(original))
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('Left out the block "gone"'))
    const projects = listProjects()
    expect(projects).toHaveLength(2)
    expect(projects.find(({ id }) => id === original.id)).toEqual(original)
  })

  it('refuses other files', async () => {
    render(<App catalog={fixtureCatalog} />)
    importFile('BR2_x86_64=y')
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('not valid JSON'))
    expect(listProjects()).toEqual([])
  })

  it('deletes only after confirmation', () => {
    saveProject(project())
    render(<App catalog={fixtureCatalog} />)
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    fireEvent.click(screen.getByRole('button', { name: 'Keep' }))
    expect(listProjects()).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(listProjects()).toEqual([])
  })

  it('renames and duplicates', () => {
    saveProject(project())
    render(<App catalog={fixtureCatalog} />)
    fireEvent.click(screen.getByRole('button', { name: 'Rename' }))
    fireEvent.change(screen.getByLabelText('Project name'), { target: { value: 'Router' } })
    fireEvent.submit(screen.getByLabelText('Project name').closest('form')!)
    fireEvent.click(screen.getByRole('button', { name: 'Duplicate' }))
    expect(listProjects().map(({ name }) => name).sort()).toEqual(['Router', 'Router copy'])
  })
})

describe('editor', () => {
  it('adds a block from the search, once, and saves it on leaving', async () => {
    edit(project())
    press(' ')
    type('block a')
    press('Enter', searchBox()!)
    expect(searchBox()).toBeNull()
    expect(screen.getByText('What A is.')).toBeDefined()
    press(' ')
    expect(option('Block A').getAttribute('aria-disabled')).toBe('true')
    type('block a')
    press('Enter', searchBox()!)
    press('Escape', searchBox()!)
    expect(searchBox()).toBeNull()
    goTo('#/')
    expect(listProjects()[0]?.blocks).toMatchObject([{ block: 'a' }])
    await waitFor(() => expect(screen.getByText('OS Garage')).toBeDefined())
  })

  it('does not open the search while typing', () => {
    edit(project())
    press(' ', screen.getByLabelText('Project name'))
    expect(searchBox()).toBeNull()
  })

  it('stays open for more with Shift and moves with the arrows', () => {
    edit(project())
    press(' ')
    fireEvent.keyDown(searchBox()!, { key: 'Enter', shiftKey: true })
    expect(option('Block A').getAttribute('aria-disabled')).toBe('true')
    expect(option('Block B').getAttribute('aria-selected')).toBe('true')
    press('ArrowDown', searchBox()!)
    press('Enter', searchBox()!)
    goTo('#/')
    expect(listProjects()[0]?.blocks.map(({ block }) => block)).toEqual(['a', 'c'])
  })

  it('opens the search on a right click and the pie on a right-button flick', () => {
    edit(project())
    const canvas = screen.getByRole('main')
    fireEvent.pointerDown(canvas, { button: 2, clientX: 100, clientY: 100 })
    fireEvent.pointerUp(canvas, { button: 2, clientX: 102, clientY: 100 })
    expect(searchBox()).not.toBeNull()
    press('Escape', searchBox()!)
    fireEvent.pointerDown(canvas, { button: 2, clientX: 100, clientY: 100 })
    fireEvent.pointerMove(canvas, { clientX: 100, clientY: 140 })
    expect(screen.getByRole('menu')).toBeDefined()
    press('5', screen.getByRole('menu'))
    goTo('#/')
    expect(listProjects()[0]?.blocks).toMatchObject([{ block: 'a' }])
  })

  it('does not save just because a project was opened', () => {
    const saved = project({ blocks: [{ block: 'gone', x: 0, y: 0 }] })
    edit(saved)
    expect(screen.getByText(/Left out the block "gone"/)).toBeDefined()
    goTo('#/')
    expect(listProjects()).toEqual([saved])
  })

  it('drops a build result once the arrangement changes', () => {
    edit(project({ blocks: [{ block: 'a', x: 0, y: 0 }] }))
    fireEvent.click(screen.getByRole('button', { name: 'Build' }))
    expect(screen.getByText(/not a combination/)).toBeDefined()
    press(' ')
    press('Enter', searchBox()!)
    expect(screen.queryByText(/not a combination/)).toBeNull()
  })

  it('explains an empty catalog instead of exporting', () => {
    edit(project(), { ...shipped, blocks: [], connections: [], combinations: [] })
    fireEvent.click(screen.getByRole('button', { name: 'Build' }))
    expect(screen.getByText(/No known-good combinations/)).toBeDefined()
    expect(screen.queryByRole('button', { name: /Download/ })).toBeNull()
  })

  it('shows the base system and what a block changes in it', () => {
    edit(project({ blocks: [{ block: 'a', x: 0, y: 0 }] }))
    const part = screen.getByRole('button', { name: /^Part/ })
    expect(part.textContent).toContain('fancy')
    fireEvent.mouseEnter(part)
    expect(screen.getByText('Changed by Block A')).toBeDefined()
    expect(screen.getByText('What the part is.')).toBeDefined()
  })

  it('changes a setting of a selected part, builds with it and saves it', () => {
    const { unmount } = edit(project({
      blocks: [{ block: 'a', x: 0, y: 0 }, { block: 'b', x: 1, y: 1 }], connections: [['a', 'b']],
    }))
    const part = screen.getByRole('button', { name: /^Part/ })
    fireEvent.mouseEnter(part)
    fireEvent.click(part)
    fireEvent.mouseLeave(part)
    const size = () => screen.getByLabelText('Size') as HTMLInputElement
    fireEvent.change(size(), { target: { value: '5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Build' }))
    expect(screen.getAllByText(/Use a whole number of MiB/).length).toBeGreaterThan(1)
    fireEvent.change(size(), { target: { value: '80' } })
    fireEvent.click(screen.getByRole('button', { name: 'Build' }))
    expect(screen.getByText(/Tested combination, custom settings/)).toBeDefined()
    expect(screen.getByText('Size: 80 MiB')).toBeDefined()
    unmount()
    expect(listProjects()[0]?.settings).toEqual({ size: '80' })
  })

  it('goes back to the tested value with Reset and stores nothing', () => {
    edit(project({ settings: { size: '80' } }))
    fireEvent.click(screen.getByRole('button', { name: /^Part/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Reset Size' }))
    expect((screen.getByLabelText('Size') as HTMLInputElement).value).toBe('60')
    goTo('#/')
    expect(listProjects()[0]?.settings).toEqual({})
  })

  it('says when a project does not exist', () => {
    window.location.hash = '#/p/nope'
    render(<App catalog={fixtureCatalog} />)
    expect(screen.getByText('Project not found')).toBeDefined()
  })
})
