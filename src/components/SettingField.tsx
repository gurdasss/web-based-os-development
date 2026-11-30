import { useId } from 'react'
import { isCustom, settingProblem, settingValue } from '../domain/settings'
import type { Setting, SettingValues } from '../domain/types'
import styles from './SettingField.module.css'

interface Props {
  setting: Setting
  values: SettingValues
  onChange: (id: string, value: string) => void
}

export function SettingField({ setting, values, onChange }: Props) {
  const id = useId()
  const value = settingValue(setting, values)
  const problem = settingProblem(setting, value)
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{setting.label}</label>
      <div className={styles.row}>
        <input
          id={id}
          type="text"
          inputMode={setting.kind === 'mebibytes' ? 'numeric' : undefined}
          value={value}
          maxLength={setting.kind === 'mebibytes' ? 7 : setting.maxLength}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={problem !== null}
          aria-describedby={`${id}-help`}
          onChange={(event) => onChange(setting.id, event.target.value)}
        />
        {setting.kind === 'mebibytes' && <span>MiB</span>}
        {isCustom(setting, values) && (
          <button type="button" className="quiet" aria-label={`Reset ${setting.label}`} onClick={() => onChange(setting.id, setting.default)}>
            Reset
          </button>
        )}
      </div>
      <p id={`${id}-help`} className={problem ? styles.problem : undefined}>{problem ?? setting.help}</p>
    </div>
  )
}
