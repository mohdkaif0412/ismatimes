import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { buttonStyle, Notice } from '@/components/site/Notice'
import { homePath } from '@/lib/paths'
import type { FormResult } from '@/lib/server/form'
import { TEXT, type Language } from '@/site/text'

export type ResultProps = { params: Promise<{ result: string }> }

export const metadata: Metadata = { title: 'ISMA TIMES', robots: { index: false, follow: false } }

/** What happened after a form was sent. */
export async function ResultPage({ params, language }: ResultProps & { language: Language }) {
  const { result } = await params
  const results = TEXT[language].formResults
  if (!(result in results)) notFound()
  const [title, text] = results[result as FormResult]
  return (
    <Notice heading="h1" title={title} text={text}>
      <Link href={homePath(language)} prefetch={false} className={buttonStyle}>
        {TEXT[language].goHome}
      </Link>
    </Notice>
  )
}
