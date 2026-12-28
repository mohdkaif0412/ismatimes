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
    readShell(payload, 'en'),
    readNewest(payload, 'en', [], 4),
  ])
  return (
    <MissingPage links={shell.sections} newest={newest} language="en">
      <SearchForm language="en" />
      <Link href="/en/" prefetch={false} className={`${buttonStyle} mt-5`}>
        {TEXT.en.goHome}
      </Link>
    </MissingPage>
  )
}
