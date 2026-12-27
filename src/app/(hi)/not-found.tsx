import Link from 'next/link'

import { SearchForm } from '@/components/site/forms'
import { buttonStyle, Notice } from '@/components/site/Notice'
import { TEXT } from '@/site/text'

export default function NotFound() {
  const t = TEXT.hi
  return (
    <Notice heading="h1" title={t.missingTitle} text={t.missingText}>
      <div className="mb-8 max-w-text">
        <SearchForm />
      </div>
      <Link href="/" prefetch={false} className={buttonStyle}>
        {t.goHome}
      </Link>
    </Notice>
  )
}
