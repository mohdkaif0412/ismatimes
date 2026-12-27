import config from '@payload-config'
import Link from 'next/link'
import { getPayload } from 'payload'

import { MissingPage } from '@/components/site/MissingPage'
import { SearchForm } from '@/components/site/forms'
import { buttonStyle } from '@/components/site/Notice'
import { readNewest } from '@/site/lists'
import { readShell } from '@/site/shell'
import { TEXT } from '@/site/text'

export default async function NotFound() {
  const payload = await getPayload({ config })
  const [shell, newest] = await Promise.all([
    readShell(payload, 'hi'),
    readNewest(payload, 'hi', [], 4),
  ])
  return (
    <MissingPage links={shell.sections} newest={newest} language="hi">
      <SearchForm />
      <Link href="/" prefetch={false} className={`${buttonStyle} mt-5`}>
        {TEXT.hi.goHome}
      </Link>
    </MissingPage>
  )
}
