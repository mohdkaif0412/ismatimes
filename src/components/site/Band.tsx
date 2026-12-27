import { canSendMail } from '@/lib/server/mail'
import type { Shell } from '@/site/shell'
import { TEXT, type Language } from '@/site/text'
import { JoinForm } from './forms'
import { WhatsAppIcon } from './icons'
import { buttonStyle } from './Notice'

/** Newsletter and WhatsApp in one row. Shows only what works, and nothing if neither does. */
export function Band({
  shell,
  language,
  inFooter,
}: {
  shell: Shell
  language: Language
  inFooter?: boolean
}) {
  if (!canSendMail && !shell.whatsapp) return null
  const t = TEXT[language]
  return (
    <section
      data-band=""
      aria-label={t.bandTitle}
      className={inFooter ? 'border-line border-b' : 'brand-band mt-9 lg:mt-14'}
    >
      <div className="wrap grid items-center gap-x-12 gap-y-6 py-9 lg:grid-cols-2 lg:py-12">
        <div>
          <h2 className="text-h1">{t.bandTitle}</h2>
          <p className="text-soft mt-1">{canSendMail ? t.forms.newsletterText : t.whatsappText}</p>
        </div>
        <div className="space-y-4">
          {canSendMail && <JoinForm language={language} />}
          {shell.whatsapp && (
            <a href={shell.whatsapp} className={buttonStyle}>
              <WhatsAppIcon className="size-5" /> {t.whatsapp}
            </a>
          )}
        </div>
      </div>
    </section>
  )
}
