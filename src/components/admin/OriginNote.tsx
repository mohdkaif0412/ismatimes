'use client'

import { useFormFields, useTranslation } from '@payloadcms/ui'

import { adminLanguage, say } from '../../admin/words'
import { isOrigin, ORIGIN_NOTES } from '../../incoming/origins'

/** Above the text of a draft from a free source: what may be done with it. */
export function OriginNote() {
  const language = adminLanguage(useTranslation().i18n.language)
  const origin = useFormFields(([fields]) => fields.origin?.value)
  if (!isOrigin(origin)) return null
  return (
    <aside className="it-guide" aria-label={say('इस स्रोत के नियम', language)}>
      <strong>{say('इस स्रोत के नियम', language)}</strong>
      <p>{say(ORIGIN_NOTES[origin], language)}</p>
    </aside>
  )
}
