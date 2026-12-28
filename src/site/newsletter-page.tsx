import type { Metadata } from 'next'

import { formAction, JoinForm } from '@/components/site/forms'
import { buttonStyle, Notice } from '@/components/site/Notice'
import { canSendMail } from '@/lib/server/mail'
import { TEXT, type Language } from '@/site/text'

export type NewsletterProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export const newsletterMetadata = (language: Language): Metadata => ({
  title: TEXT[language].forms.newsletter,
  robots: { index: false, follow: true },
  // The link in the email is secret, so it is never passed on to another website.
  referrer: 'no-referrer',
})

/**
 * Links in our emails lead here. The reader presses a button, because some mail programs open every
 * link by themselves and would otherwise confirm or stop the newsletter for them.
 */
export async function NewsletterPage({
  searchParams,
  language,
}: NewsletterProps & { language: Language }) {
  const t = TEXT[language].forms
  const { confirm, stop } = await searchParams
  const token = confirm ?? stop
  if (typeof token === 'string') {
    const step = confirm ? 'confirm' : 'stop'
    return (
      <Notice heading="h1" title={t[step].title} text={t[step].text}>
        <form method="post" action={formAction(`/api/newsletter/${step}`, language)}>
          <input type="hidden" name="token" value={token} />
          <button type="submit" className={buttonStyle}>
            {t[step].button}
          </button>
        </form>
      </Notice>
    )
  }
  return (
    <Notice heading="h1" title={t.newsletter} text={t.newsletterText}>
      <div className="max-w-text" data-band="">
        {canSendMail && <JoinForm language={language} />}
      </div>
    </Notice>
  )
}
