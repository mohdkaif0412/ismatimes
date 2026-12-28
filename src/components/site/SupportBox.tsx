import { readSupport } from '@/site/support'
import { TEXT, type Language } from '@/site/text'
import { buttonStyle } from './Notice'

/** Readers can help with money. Hidden until the paper has filled in its account. */
export async function SupportBox({
  language,
  className = '',
}: {
  language: Language
  className?: string
}) {
  const support = await readSupport(language)
  if (!support) return null
  const t = TEXT[language]
  return (
    <section
      data-no-voice=""
      className={`border-line bg-paper rounded-card border p-5 lg:p-6 print:hidden ${className}`}
    >
      <h2 className="text-h3">{t.supportTitle}</h2>
      <p className="text-ui mt-2">{support.text ?? t.supportText}</p>
      <a href={support.href} rel="noopener" className={`${buttonStyle} mt-4`}>
        {t.supportButton}
      </a>
      {support.upiId && (
        <p className="text-small text-soft mt-3">
          UPI ID: <span className="text-ink strong break-all select-all">{support.upiId}</span>
        </p>
      )}
    </section>
  )
}
