import { describe, expect, it } from 'vitest'
import { fixtureCatalog as catalog } from '../test/fixtures'
import { copyProject, createProject, fitToCatalog, parseProject, projectFilename, serializeProject, type Project } from './project'

const sample: Project = {
  ...createProject('  My   OS ', catalog.base.buildrootVersion, 1000),
  blocks: [{ block: 'a', x: 1, y: 2 }, { block: 'b', x: 3.5, y: -4 }],
  connections: [['b', 'a']],
  settings: { size: '80' },
}
const error = (change: object | string) => {
  const result = parseProject(typeof change === 'string' ? change : JSON.stringify({ ...sample, ...change }))
  return result.ok ? null : result.error
}

describe('project files', () => {
  it('round-trips', () => {
    expect(sample.name).toBe('My OS')
    expect(parseProject(serializeProject(sample))).toEqual({ ok: true, project: sample })
    expect(fitToCatalog(sample, catalog)).toEqual({ project: sample, notices: [] })
  })

  it('refuses files that are not sound projects', () => {
    expect(error('nope')).toContain('not valid JSON')
    expect(error('[]')).toContain('not an OS Builder project')
    expect(error('x'.repeat(1_000_001))).toContain('too large')
    expect(error({ version: 3 })).toContain('different version')
    for (const change of [
      { id: 5 }, { id: '' }, { updatedAt: 'now' }, { blocks: {} }, { blocks: [{ block: 'a', x: null, y: 0 }] },
      { blocks: [{ block: 'a', x: 0, y: 0 }, { block: 'a', x: 1, y: 1 }] }, { connections: [['a']] }, { settings: undefined }, { settings: { size: 80 } }, { settings: { size: 'x'.repeat(201) } }, { connections: [[1, 2]] },
    ]) {
      expect(error(change)).toContain('damaged')
    }
  })

  it('reports and leaves out what the catalog does not have', () => {
    const { project, notices } = fitToCatalog(
      {
        ...sample,
        buildrootVersion: 'old',
        blocks: [...sample.blocks, { block: 'gone', x: 0, y: 0 }, { block: 'c', x: 0, y: 0 }],
        connections: [['a', 'b'], ['b', 'a'], ['a', 'gone'], ['a', 'c']],
        settings: { size: '80', gone: '1' },
      },
      catalog,
    )
    expect(project.blocks.map(({ block }) => block)).toEqual(['a', 'b', 'c'])
    expect(project.connections).toEqual([['a', 'b']])
    expect(project.settings).toEqual({ size: '80' })
    expect(notices).toHaveLength(5)
  })

  it('reads version 1 files, which had no settings', () => {
    const old = { ...sample, version: 1, settings: undefined }
    expect(parseProject(JSON.stringify(old))).toEqual({ ok: true, project: { ...sample, settings: {} } })
  })

  it('copies under a new id', () => {
    expect(copyProject(sample).id).not.toBe(sample.id)
  })

  it('makes safe filenames', () => {
    expect(projectFilename('../My OS: v2!')).toBe('my-os-v2.osbuilder.json')
    expect(projectFilename('日本')).toBe('project.osbuilder.json')
  })
})
