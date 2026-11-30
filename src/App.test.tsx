import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { App } from './App'
import { createProject, serializeProject, type Project } from './domain/project'
import { projectPath } from './route'
import { listProjects, saveProject } from './storage'
import { fixtureCatalog } from './test/fixtures'

const goTo = (hash: string) =>
  act(() => {
    window.location.hash = hash
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  })

const project = (change: Partial<Project> = {}): Project => ({
  ...createProject('Mine', fixtureCatalog, 1000), ...change,
})

const edit = (saved: Project) => {
  saveProject(saved)
  window.location.hash = projectPath(saved.id)
  return render(<App catalog={fixtureCatalog} />)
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
  const status = () => screen.getByRole('status').textContent
  const part = (name: RegExp) => screen.getByRole('button', { name })
  const openBuild = () => fireEvent.click(screen.getByRole('button', { name: 'Build' }))

  it('adds a block from the search, once, and saves it on leaving', async () => {
    edit(project())
    press(' ')
    type('block a')
    press('Enter', searchBox()!)
    expect(searchBox()).toBeNull()
    expect(screen.getByText('What A is.')).toBeDefined()
    press(' ')
    type('block a')
    press('Enter', searchBox()!)
    goTo('#/')
    expect(listProjects()[0]?.blocks).toMatchObject([{ block: 'a' }])
    await waitFor(() => expect(screen.getByText('OS Garage')).toBeDefined())
  })

  it('opens the search on a right click, but not while typing', () => {
    edit(project())
    press(' ', screen.getByLabelText('Project name'))
    expect(searchBox()).toBeNull()
    fireEvent.contextMenu(screen.getByRole('main'))
    expect(searchBox()).not.toBeNull()
  })

  it('stays open for more with Shift and moves with the arrows', () => {
    edit(project())
    press(' ')
    fireEvent.keyDown(searchBox()!, { key: 'Enter', shiftKey: true })
    expect(option('Block A').textContent).toContain('Added')
    expect(option('Block B').getAttribute('aria-selected')).toBe('true')
    press('ArrowDown', searchBox()!)
    press('Enter', searchBox()!)
    goTo('#/')
    expect(listProjects()[0]?.blocks.map(({ block }) => block)).toEqual(['a', 'c'])
  })

  it('makes choices from the search and from the details, with a live status', () => {
    edit(project())
    expect(status()).toBe('Tested')
    press(' ')
    type('fancy')
    press('Enter', searchBox()!)
    expect(status()).toBe('Not tested')
    expect((screen.getByRole('radio', { name: /Fancy/ }) as HTMLInputElement).checked).toBe(true)
    fireEvent.click(screen.getByRole('radio', { name: /Plain/ }))
    expect(status()).toBe('Tested')
  })

  it('says what a block needs and fixes it on request', () => {
    edit(project({ blocks: [{ block: 'b', x: 0, y: 0 }] }))
    expect(status()).toBe('Needs Fancy')
    fireEvent.click(part(/^Needs Fancy/))
    expect(screen.getByText('What B gets from a fancy disk.')).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'Set Disk to Fancy' }))
    expect(status()).toBe('Tested')
    expect(part(/^B on fancy/)).toBeDefined()
  })

  it('offers downloads only for tested systems, and follows changes', () => {
    edit(project({ blocks: [{ block: 'a', x: 0, y: 0 }] }))
    openBuild()
    expect(screen.getByText(/Nobody has built and booted/)).toBeDefined()
    expect(screen.queryByRole('button', { name: 'Download config' })).toBeNull()
    press(' ')
    type('block c')
    press('Enter', searchBox()!)
    expect(screen.getByRole('button', { name: 'Download config' })).toBeDefined()
  })

  it('removes the selected block with a key or the button, but not while typing', () => {
    edit(project({ blocks: [{ block: 'a', x: 0, y: 0 }, { block: 'c', x: 0, y: 99 }] }))
    press(' ')
    type('block a')
    press('Enter', searchBox()!)
    press('Delete', screen.getByLabelText('Project name'))
    press('Delete')
    press(' ')
    type('block c')
    press('Enter', searchBox()!)
    fireEvent.click(screen.getByRole('button', { name: 'Remove component' }))
    goTo('#/')
    expect(listProjects()[0]?.blocks).toEqual([])
  })

  it('changes a setting of a selected part, builds with it and saves it', () => {
    const { unmount } = edit(project())
    const disk = part(/^Disk/)
    fireEvent.mouseEnter(disk)
    fireEvent.click(disk)
    fireEvent.mouseLeave(disk)
    const size = () => screen.getByLabelText('Size')
    fireEvent.change(size(), { target: { value: '5' } })
    expect(status()).toBe('Check Size')
    fireEvent.change(size(), { target: { value: '80' } })
    expect(status()).toBe('Tested, custom settings')
    openBuild()
    expect(screen.getByText('Size: 80 MiB')).toBeDefined()
    unmount()
    expect(listProjects()[0]?.settings).toEqual({ size: '80' })
  })

  it('goes back to the tested value with Reset and stores nothing', () => {
    edit(project({ settings: { size: '80' } }))
    fireEvent.click(part(/^Disk/))
    fireEvent.click(screen.getByRole('button', { name: 'Reset Size' }))
    expect((screen.getByLabelText('Size') as HTMLInputElement).value).toBe('60')
    goTo('#/')
    expect(listProjects()[0]?.settings).toEqual({})
  })

  it('does not save just because a project was opened', () => {
    const saved = project({ blocks: [{ block: 'gone', x: 0, y: 0 }] })
    edit(saved)
    expect(screen.getByText(/Left out the block "gone"/)).toBeDefined()
    goTo('#/')
    expect(listProjects()).toEqual([saved])
  })

  it('says when a project does not exist', () => {
    window.location.hash = '#/p/nope'
    render(<App catalog={fixtureCatalog} />)
    expect(screen.getByText('Project not found')).toBeDefined()
  })
})
