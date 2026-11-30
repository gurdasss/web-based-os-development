import type { BuildResult } from '../domain/build'
import type { BaseConfig } from '../domain/types'
import { CONFIG_FILENAME, USAGE_FILENAME, usageReadme } from '../domain/usage'
import styles from './BuildPanel.module.css'
import { downloadText } from './download'

interface Props {
  base: BaseConfig
  result: BuildResult | null
  onBuild: () => void
}

export function BuildPanel({ base, result, onBuild }: Props) {
  return (
    <section className={styles.build}>
      <button type="button" className="primary" onClick={onBuild}>
        Build
      </button>
      <div role="status">
        {result?.ok === false && (
          <ul className={styles.issues}>
            {result.issues.map((issue) => (
              <li key={issue.message}>{issue.message}</li>
            ))}
          </ul>
        )}
        {result?.ok && (
          <>
            <p className={styles.valid}>
              {result.custom.length > 0 ? 'Tested combination, custom settings' : 'Tested combination'}: {result.combination.label}
            </p>
            {result.custom.length > 0 && (
              <div className={styles.custom}>
                <p>These settings have not been booted:</p>
                <ul>{result.custom.map((line) => <li key={line}>{line}</li>)}</ul>
              </div>
            )}
            <button type="button" onClick={() => downloadText(CONFIG_FILENAME, result.config)}>
              Download {CONFIG_FILENAME}
            </button>
            <button type="button" onClick={() => downloadText(USAGE_FILENAME, usageReadme(base))}>
              Download {USAGE_FILENAME}
            </button>
            <details className={styles.preview}>
              <summary>Show the config</summary>
              <pre>{result.config}</pre>
            </details>
          </>
        )}
      </div>
    </section>
  )
}
