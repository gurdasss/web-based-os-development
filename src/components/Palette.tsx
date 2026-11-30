import type { BlockDefinition, BlockId } from '../domain/types'
import type { Focus } from './DetailsPanel'
import { DRAG_TYPE } from './dragType'
import styles from './Palette.module.css'

interface Props {
  blocks: readonly BlockDefinition[]
  placed: readonly BlockId[]
  onAdd: (id: BlockId) => void
  onFocus: (focus: Focus) => void
}

export function Palette({ blocks, placed, onAdd, onFocus }: Props) {
  const categories = [...new Set(blocks.map((block) => block.category))]
  return (
    <>
      <h2 className={styles.title}>Components</h2>
      {blocks.length === 0 && <p className={styles.empty}>The catalog is empty.</p>}
      {categories.map((category) => (
        <section key={category}>
          <h3 className={styles.category}>{category}</h3>
          {blocks
            .filter((block) => block.category === category)
            .map((block) => {
              const used = placed.includes(block.id)
              const focus = () => onFocus({ kind: 'block', id: block.id })
              return (
                <button
                  key={block.id}
                  type="button"
                  className={styles.item}
                  aria-disabled={used}
                  draggable={!used}
                  onDragStart={(event) => event.dataTransfer.setData(DRAG_TYPE, block.id)}
                  onMouseEnter={focus}
                  onFocus={focus}
                  onClick={() => !used && onAdd(block.id)}
                >
                  {block.label}
                </button>
              )
            })}
        </section>
      ))}
    </>
  )
}
