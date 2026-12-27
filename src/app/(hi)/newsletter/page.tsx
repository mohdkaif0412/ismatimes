import type { Metadata } from 'next'

import { JoinForm } from '@/components/site/forms'
import { buttonStyle, Notice } from '@/components/site/Notice'
import { canSendMail } from '@/lib/server/mail'
import { TEXT } from '@/site/text'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

const t = TEXT.hi.forms
export const metadata: Metadata = {
  title: t.newsletter,
  robots: { index: false, follow: true },
  // The link in the email is secret, so it is never passed on to another website.
  referrer: 'no-referrer',
}

/**
 * Links in our emails lead here. The reader presses a button, because some mail programs open every
 * link by themselves and would otherwise confirm or stop the newsletter for them.
 */
export default async function NewsletterPage({ searchParams }: Props) {
  const { confirm, stop } = await searchParams
  const token = confirm ?? stop
  if (typeof token === 'string') {
    const step = confirm ? 'confirm' : 'stop'
    return (
      <Notice heading="h1" title={t[step].title} text={t[step].text}>
        <form method="post" action={`/api/newsletter/${step}`}>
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
        {canSendMail && <JoinForm language="hi" />}
      </div>
    </Notice>
  )
}
