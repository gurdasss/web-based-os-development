import type { ReactNode } from 'react'
import { findBlock, findConnection, findPart, partChange } from '../domain/catalog'
import { formatOption } from '../domain/config'
import { settingOptions, settingProblem, settingsOf, settingValue } from '../domain/settings'
import type { BlockId, BlockPair, Catalog, ConfigFragment, Setting, SettingValues } from '../domain/types'
import styles from './DetailsPanel.module.css'
import { SettingField } from './SettingField'

export type Focus = { kind: 'block'; id: BlockId } | { kind: 'connection'; pair: BlockPair } | { kind: 'part'; id: string }

interface Props {
  catalog: Catalog
  placed: readonly BlockId[]
  focus: Focus | null
  values: SettingValues
  onChangeSetting: (id: string, value: string) => void
}

export function DetailsPanel({ catalog, placed, focus, values, onChangeSetting }: Props) {
  const fields = (settings: readonly Setting[]) =>
    settings.length > 0 && (
      <>
        <h3>Settings</h3>
        {settings.map((setting) => (
          <SettingField key={setting.id} setting={setting} values={values} onChange={onChangeSetting} />
        ))}
      </>
    )

  if (focus?.kind === 'block') {
    const block = findBlock(catalog, focus.id)
    if (block) {
      const settings = settingsOf(catalog, { kind: 'block', id: block.id })
      return (
        <Details title={block.label}>
          <p>{block.what}</p>
          <h3>Why it might be needed</h3>
          <p>{block.why}</p>
          {placed.includes(block.id) && fields(settings)}
          <Options options={{ ...block.config, ...applied(settings, values) }} />
        </Details>
      )
    }
  }
  if (focus?.kind === 'part') {
    const part = findPart(catalog, focus.id)
    if (part) {
      const change = partChange(catalog, part.id, placed)
      const settings = settingsOf(catalog, { kind: 'part', id: part.id })
      const shown = { ...part.options, ...change?.block.config, ...applied(settings, values) }
      const hasDefaults = Object.entries(part.options).some(
        ([option, value]) => !(option in catalog.base.config) && shown[option] === value,
      )
      return (
        <Details title={part.label}>
          <p>{part.what}</p>
          {change && (
            <>
              <h3>Changed by {change.block.label}</h3>
              <p>{change.value} instead of {part.value}. {change.block.what}</p>
            </>
          )}
          {fields(settings)}
          <Options options={shown} />
          {hasDefaults && (
            <p className={styles.note}>Options that are Buildroot defaults are not written to the exported config.</p>
          )}
        </Details>
      )
    }
  }
  if (focus?.kind === 'connection') {
    const connection = findConnection(catalog, focus.pair)
    if (connection) {
      const labels = connection.between.map((id) => findBlock(catalog, id)?.label ?? id)
      return (
        <Details title={connection.title}>
          <p className={styles.note}>{labels.join(' works with ')}</p>
          <p>{connection.explanation}</p>
        </Details>
      )
    }
  }
  return (
    <Details title="Details">
      <p>Hover over a block, a connection or a part of the base system to see what it does. Click one to keep it here and change its settings.</p>
    </Details>
  )
}

/** Options from settings that are usable as they stand. */
function applied(settings: readonly Setting[], values: SettingValues): ConfigFragment {
  return settingOptions(settings.filter((setting) => !settingProblem(setting, settingValue(setting, values))), values)
}

function Details({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.details}>
      <h2>{title}</h2>
      {children}
    </section>
  )
}

function Options({ options }: { options: ConfigFragment }) {
  const entries = Object.entries(options)
  if (entries.length === 0) return null
  return (
    <>
      <h3>Buildroot options</h3>
      <pre>{entries.map(([option, value]) => formatOption(option, value)).join('\n')}</pre>
    </>
  )
}
