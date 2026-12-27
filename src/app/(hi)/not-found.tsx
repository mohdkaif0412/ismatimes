import Link from 'next/link'

import { buttonStyle, Notice } from '@/components/site/Notice'
import { TEXT } from '@/site/text'

export default function NotFound() {
  const t = TEXT.hi
  return (
    <Notice heading="h1" title={t.missingTitle} text={t.missingText}>
      <Link href="/" prefetch={false} className={buttonStyle}>
        {t.goHome}
      </Link>
    </Notice>
  )
}
