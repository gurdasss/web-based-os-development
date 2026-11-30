/** Something the details can be about: what is selected, or hovered over. */
export interface Focus {
  kind: 'block' | 'part' | 'link'
  id: string
}

export const sameFocus = (a: Focus | null, b: Focus | null) => a?.kind === b?.kind && a?.id === b?.id
