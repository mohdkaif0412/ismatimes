/** Payload gives a linked item either as an id or as the full item. This always gives the id. */
export function idOf(value: unknown): number | null {
  if (typeof value === 'number') return value
  if (value && typeof value === 'object' && 'id' in value && typeof value.id === 'number') {
    return value.id
  }
  return null
}

export const idsOf = (values: unknown): number[] =>
  Array.isArray(values) ? values.map(idOf).filter((id) => id !== null) : []
