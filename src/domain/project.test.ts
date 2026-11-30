import { describe, expect, it } from 'vitest'
import { fixtureCatalog as catalog } from '../test/fixtures'
import { copyProject, createProject, fitToCatalog, parseProject, projectFilename, serializeProject, type Project } from './project'

const sample: Project = {
  ...createProject('  My   OS ', catalog, 1000),
  blocks: [{ block: 'a', x: 1, y: 2 }, { block: 'b', x: 3.5, y: -4 }],
  choices: { disk: 'fancy' },
  settings: { size: '80' },
}
const error = (change: object | string) => {
  const result = parseProject(typeof change === 'string' ? change : JSON.stringify({ ...sample, ...change }))
  return result.ok ? null : result.error
}

describe('project files', () => {
  it('round-trip', () => {
    expect(sample.name).toBe('My OS')
    expect(parseProject(serializeProject(sample))).toEqual({ ok: true, project: sample })
    expect(fitToCatalog(sample, catalog)).toEqual({ project: sample, notices: [] })
  })

  it('start with the first choice of every part', () => {
    expect(createProject('x', catalog).choices).toEqual({ disk: 'plain' })
  })

  it('are refused when they are not sound', () => {
    expect(error('nope')).toContain('not valid JSON')
    expect(error('[]')).toContain('not an OS Builder project')
    expect(error('x'.repeat(1_000_001))).toContain('too large')
    expect(error({ version: 2 })).toContain('different version')
    for (const change of [
      { id: 5 }, { id: '' }, { updatedAt: 'now' }, { blocks: {} }, { blocks: [{ block: 'a', x: null, y: 0 }] },
      { blocks: [{ block: 'a', x: 0, y: 0 }, { block: 'a', x: 1, y: 1 }] }, { choices: undefined }, { choices: { disk: 1 } },
      { settings: undefined }, { settings: { size: 80 } }, { settings: { size: 'x'.repeat(201) } },
    ]) {
      expect(error(change)).toContain('damaged')
    }
  })

  it('report and leave out what the catalog does not have', () => {
    const { project, notices } = fitToCatalog(
      {
        ...sample,
        buildrootVersion: 'old',
        blocks: [...sample.blocks, { block: 'gone', x: 0, y: 0 }],
        choices: { disk: 'gone', other: 'x' },
        settings: { size: '80', gone: '1' },
      },
      catalog,
    )
    expect(project.blocks.map(({ block }) => block)).toEqual(['a', 'b'])
    expect(project.choices).toEqual({ disk: 'plain' })
    expect(project.settings).toEqual({ size: '80' })
    expect(notices).toHaveLength(5)
  })

  it('are copied under a new id', () => {
    expect(copyProject(sample).id).not.toBe(sample.id)
  })

  it('get safe filenames', () => {
    expect(projectFilename('../My OS: v2!')).toBe('my-os-v2.osbuilder.json')
    expect(projectFilename('日本')).toBe('project.osbuilder.json')
  })
})
