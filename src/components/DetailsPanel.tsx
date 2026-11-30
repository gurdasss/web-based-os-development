import type { ReactNode } from 'react'
import { activeLinks, currentChoice, findBlock, findChoice, findPart } from '../domain/catalog'
import { formatOption } from '../domain/config'
import { activeSettings, settingOptions, settingProblem, settingValue } from '../domain/settings'
import type { Catalog, ConfigFragment, Design, Setting } from '../domain/types'
import styles from './DetailsPanel.module.css'
import type { Focus } from './focus'
import { SettingField } from './SettingField'

interface Props {
  catalog: Catalog
  design: Design
  focus: Focus | null
  onChoose: (part: string, choice: string) => void
  onChangeSetting: (id: string, value: string) => void
  onRemoveBlock: (id: string) => void
}

/** What something is, how it can be changed, and the options behind it. The same for blocks and parts. */
export function DetailsPanel({ catalog, design, focus, onChoose, onChangeSetting, onRemoveBlock }: Props) {
  const settings = activeSettings(catalog, design).filter(({ owner }) => owner.kind === focus?.kind && owner.id === focus.id)
  const fields = settings.length > 0 && (
    <>
      <h3>Settings</h3>
      {settings.map((setting) => (
        <SettingField key={setting.id} setting={setting} values={design.settings} onChange={onChangeSetting} />
      ))}
    </>
  )
  const needs = activeLinks(catalog, design).filter(({ link }) => link.block === focus?.id)

  if (focus?.kind === 'block') {
    const block = findBlock(catalog, focus.id)
    if (block) {
      return (
        <Details title={block.label}>
          <p>{block.what}</p>
          <h3>Why it might be needed</h3>
          <p>{block.why}</p>
          {needs.map(({ link, met }) => {
            const part = findPart(catalog, link.part)
            const choice = findChoice(part, link.choice)
            return (
              <div key={link.id}>
                <h3>Works with</h3>
                <p>{part?.label}: {choice?.label}{met && ' (set)'}</p>
                {!met && <button type="button" onClick={() => onChoose(link.part, link.choice)}>Set {part?.label} to {choice?.label}</button>}
              </div>
            )
          })}
          {fields}
          <Options options={{ ...block.config, ...usable(settings, design) }} />
          {design.blocks.includes(block.id) && (
            <button type="button" className={`quiet ${styles.remove}`} onClick={() => onRemoveBlock(block.id)}>Remove component</button>
          )}
        </Details>
      )
    }
  }
  if (focus?.kind === 'part') {
    const part = findPart(catalog, focus.id)
    if (part) {
      const choice = currentChoice(part, design.choices)
      const shown = { ...part.options, ...choice?.config, ...usable(settings, design) }
      const hasDefaults = Object.entries(part.options).some(
        ([option, value]) => !(option in catalog.base.config) && shown[option] === value,
      )
      return (
        <Details title={part.label}>
          <p>{part.what}</p>
          {part.choices && (
            <fieldset className={styles.choices}>
              <legend>Choose</legend>
              {part.choices.map((option) => (
                <label key={option.id}>
                  <input
                    type="radio"
                    name={`choice-${part.id}`}
                    checked={option.id === choice?.id}
                    onChange={() => onChoose(part.id, option.id)}
                  />
                  <span>
                    <strong>{option.label}</strong>
                    <small>{option.what}</small>
                  </span>
                </label>
              ))}
            </fieldset>
          )}
          {fields}
          <Options options={shown} />
          {hasDefaults && (
            <p className={styles.note}>Options that are Buildroot defaults are not written to the config.</p>
          )}
        </Details>
      )
    }
  }
  if (focus?.kind === 'link') {
    const active = activeLinks(catalog, design).find(({ link }) => link.id === focus.id)
    if (active) {
      const { link, met } = active
      const part = findPart(catalog, link.part)
      const choice = findChoice(part, link.choice)
      return (
        <Details title={link.title}>
          <p className={styles.note}>{findBlock(catalog, link.block)?.label} works with {part?.label}: {choice?.label}</p>
          <p>{link.explanation}</p>
          {!met && <button type="button" onClick={() => onChoose(link.part, link.choice)}>Set {part?.label} to {choice?.label}</button>}
        </Details>
      )
    }
  }
  return (
    <Details title="Details">
      <p>Hover over anything on the canvas to see what it is. Click it to keep it here and change it.</p>
    </Details>
  )
}

/** Options from settings that are usable as they stand. */
function usable(settings: readonly Setting[], { settings: values }: Design): ConfigFragment {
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
