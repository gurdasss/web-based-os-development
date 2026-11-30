import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { App } from './App'
import { catalog as shipped } from './catalog'
import { fixtureCatalog } from './test/fixtures'

describe('App', () => {
  it('explains that the catalog is empty instead of exporting', () => {
    render(<App catalog={{ ...shipped, blocks: [], connections: [], combinations: [] }} />)
    expect(screen.getByText('The catalog is empty.')).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'Build' }))
    expect(screen.getByRole('status').textContent).toContain('grounding phase')
    expect(screen.queryByRole('button', { name: /Download/ })).toBeNull()
  })

  it('explains a palette block on hover and places it once', () => {
    render(<App catalog={fixtureCatalog} />)
    const item = screen.getByRole('button', { name: 'Block A' })
    fireEvent.mouseEnter(item)
    expect(screen.getByText('What A is.')).toBeDefined()
    fireEvent.click(item)
    expect(item.getAttribute('aria-disabled')).toBe('true')
  })

  it('drops a build result once the arrangement changes', () => {
    render(<App catalog={fixtureCatalog} />)
    fireEvent.click(screen.getByRole('button', { name: 'Block A' }))
    fireEvent.click(screen.getByRole('button', { name: 'Build' }))
    expect(screen.getByRole('status').textContent).toContain('not a combination')
    fireEvent.click(screen.getByRole('button', { name: 'Block B' }))
    expect(screen.getByRole('status').textContent).toBe('')
  })
})
