import { createHash } from 'node:crypto'

import type { Article } from '../payload-types'

/** What a second person approves. If any of this changes, the approval no longer counts. */
const APPROVED_FIELDS = [
  'headline',
  'shortHeadline',
  'summary',
  'body',
  'leadImage',
  'sources',
  'correctionNotes',
  'sensitiveKinds',
  'seoTitle',
  'seoDescription',
] as const satisfies readonly (keyof Article)[]

/** Same content gives the same text, whatever the key order, empty values or row ids. */
function tidy(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(tidy)
  if (value && typeof value === 'object') {
    const entries = Object.entries(value)
      .filter(([key]) => key !== 'id')
      .map(([key, item]) => [key, tidy(item)] as const)
      .filter(([, item]) => !isEmpty(item))
      .sort(([a], [b]) => (a < b ? -1 : 1))
    return Object.fromEntries(entries)
  }
  return value
}

const isEmpty = (value: unknown) =>
  value === undefined ||
  value === null ||
  value === '' ||
  (Array.isArray(value) && value.length === 0)

export function fingerprint(story: Partial<Article>): string {
  const content = APPROVED_FIELDS.map((field) => {
    const value: unknown = story[field]
    if (field === 'leadImage' && value && typeof value === 'object' && 'id' in value)
      return value.id
    return isEmpty(value) ? null : tidy(value)
  })
  return createHash('sha256').update(JSON.stringify(content)).digest('hex')
}
