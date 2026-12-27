'use client'

import { useTranslation } from '@payloadcms/ui'

import { adminLanguage, say } from '../../admin/words'

const STEPS = [
  'सीधा जवाब: पहले पैराग्राफ़ में ही',
  'मुख्य बातें: "तथ्य बॉक्स" से',
  'पृष्ठभूमि: यह बात कहाँ से शुरू हुई',
  'घटनाक्रम: "घटनाक्रम" से, तारीखों के साथ',
  'क्या पक्का है, क्या नहीं: इसी नाम के हिस्से से',
  'स्रोत: "स्रोत और जाँच" टैब में',
]

/** A good order for an explainer. A guide only: nothing checks it. */
export function ExplainerGuide() {
  const language = adminLanguage(useTranslation().i18n.language)
  const t = (text: string) => say(text, language)
  return (
    <aside className="it-guide" aria-label={t('एक्सप्लेनर का अच्छा क्रम')}>
      <strong>{t('एक्सप्लेनर का अच्छा क्रम')}</strong>
      <ol>
        {STEPS.map((step) => (
          <li key={step}>{t(step)}</li>
        ))}
      </ol>
    </aside>
  )
}
