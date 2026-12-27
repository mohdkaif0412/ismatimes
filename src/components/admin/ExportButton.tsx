import type { TypedUser } from 'payload'

import { atLeast } from '../../access/roles'
import { adminLanguage, say } from '../../admin/words'

type Props = {
  collectionSlug?: string
  collectionConfig?: { slug: string }
  i18n: { language: string }
  user?: TypedUser | null
}

export function ExportButton({ collectionSlug, collectionConfig, i18n, user }: Props) {
  const slug = collectionSlug ?? collectionConfig?.slug
  if (!slug || !atLeast(user, 'admin')) return null
  return (
    <p>
      <a className="it-button it-button--quiet" href={`/api/${slug}/export`} download>
        {say('सूची डाउनलोड करें (CSV)', adminLanguage(i18n.language))}
      </a>
    </p>
  )
}
